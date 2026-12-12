"""Translate OpenAI-format chat requests from the browser runtime to the Claude Messages API.

The organiser's runtime speaks the OpenAI chat/completions format. This module turns such
a request into a Messages API call through the official Anthropic SDK and writes the reply
back in OpenAI format, streamed (server-sent events) or whole, including tool calls.

Thinking is switched off and effort set to low: the OpenAI format has no place to carry
thinking blocks back between tool calls, and this is a short-answer chat.
"""

import json
import re
import time
import uuid

import anthropic

FINISH = {"end_turn": "stop", "stop_sequence": "stop", "tool_use": "tool_calls",
          "max_tokens": "length", "refusal": "content_filter", "pause_turn": "stop"}

# Recommended for thinking-off routes, so tool calls are not written as text.
TOOL_NOTE = ("When you use a tool, you may say a brief sentence first. If no tool can express "
             "what the user asked for, say so instead of guessing. Do not include internal or "
             "system XML tags in your response.")

NAME_OK = re.compile(r"^[a-zA-Z0-9_-]{1,128}$")


class Names:
    """Tool names must match NAME_OK on the Claude side; keep a two-way map."""

    def __init__(self):
        self.to_claude, self.to_openai = {}, {}

    def claude(self, name):
        if name in self.to_claude:
            return self.to_claude[name]
        safe = name if NAME_OK.match(name or "") else (
            re.sub(r"[^a-zA-Z0-9_-]", "_", name or "tool")[:120] + "_" + str(len(self.to_claude)))
        self.to_claude[name], self.to_openai[safe] = safe, name
        return safe

    def openai(self, name):
        return self.to_openai.get(name, name)


def _text(content):
    if content is None:
        return ""
    if isinstance(content, str):
        return content
    return "".join(p.get("text", "") for p in content if isinstance(p, dict))


def _push(messages, role, blocks):
    blocks = [b for b in blocks if not (b["type"] == "text" and not b["text"].strip())]
    if not blocks:
        return
    if messages and messages[-1]["role"] == role:
        messages[-1]["content"].extend(blocks)
    else:
        messages.append({"role": role, "content": blocks})


def to_claude(payload, model, max_tokens, names):
    """Build Messages API keyword arguments from an OpenAI chat/completions body."""
    system, messages = [], []
    for m in payload.get("messages") or []:
        role = m.get("role")
        if role in ("system", "developer"):
            system.append(_text(m.get("content")))
        elif role == "user":
            _push(messages, "user", [{"type": "text", "text": _text(m.get("content"))}])
        elif role == "assistant":
            blocks = [{"type": "text", "text": _text(m.get("content"))}]
            for call in m.get("tool_calls") or []:
                fn = call.get("function") or {}
                try:
                    args = json.loads(fn.get("arguments") or "{}")
                except ValueError:
                    args = {}
                blocks.append({"type": "tool_use", "id": call.get("id") or "call_" + uuid.uuid4().hex,
                               "name": names.claude(fn.get("name")),
                               "input": args if isinstance(args, dict) else {"value": args}})
            _push(messages, "assistant", blocks)
        elif role == "tool":
            _push(messages, "user", [{"type": "tool_result", "tool_use_id": m.get("tool_call_id"),
                                      "content": _text(m.get("content")) or "(empty)"}])
    if not messages or messages[0]["role"] != "user":
        messages.insert(0, {"role": "user", "content": [{"type": "text", "text": "(start)"}]})

    kwargs = {
        "model": model,
        "max_tokens": max_tokens,
        "messages": messages,
        "thinking": {"type": "disabled"},
        "output_config": {"effort": "low"},
    }
    tools = []
    for t in payload.get("tools") or []:
        fn = t.get("function") or {}
        if not fn.get("name"):
            continue
        tool = {"name": names.claude(fn["name"]),
                "input_schema": fn.get("parameters") or {"type": "object", "properties": {}}}
        if fn.get("description"):
            tool["description"] = fn["description"]
        tools.append(tool)
    if tools:
        kwargs["tools"] = tools
        system.append(TOOL_NOTE)
    if system:
        kwargs["system"] = "\n\n".join(s for s in system if s)
    return kwargs


def _chunk(cid, model, delta, finish=None):
    return {"id": cid, "object": "chat.completion.chunk", "created": int(time.time()),
            "model": model, "choices": [{"index": 0, "delta": delta, "finish_reason": finish}]}


def stream_openai(events, model_label, names, write):
    """Turn a Messages event stream into OpenAI SSE lines written through write(bytes)."""
    cid = "chatcmpl-" + uuid.uuid4().hex
    send = lambda obj: write(b"data: " + json.dumps(obj).encode("utf-8") + b"\n\n")
    tool_index, finish = {}, "stop"
    for event in events:
        kind = event.type
        if kind == "message_start":
            send(_chunk(cid, model_label, {"role": "assistant", "content": ""}))
        elif kind == "content_block_start" and event.content_block.type == "tool_use":
            block = event.content_block
            tool_index[event.index] = len(tool_index)
            send(_chunk(cid, model_label, {"tool_calls": [{
                "index": tool_index[event.index], "id": block.id, "type": "function",
                "function": {"name": names.openai(block.name), "arguments": ""}}]}))
        elif kind == "content_block_delta":
            delta = event.delta
            if delta.type == "text_delta":
                send(_chunk(cid, model_label, {"content": delta.text}))
            elif delta.type == "input_json_delta" and event.index in tool_index:
                send(_chunk(cid, model_label, {"tool_calls": [{
                    "index": tool_index[event.index],
                    "function": {"arguments": delta.partial_json}}]}))
        elif kind == "message_delta" and event.delta.stop_reason:
            finish = FINISH.get(event.delta.stop_reason, "stop")
    send(_chunk(cid, model_label, {}, finish))
    write(b"data: [DONE]\n\n")


def complete_openai(client, kwargs, model_label, names):
    """Run a whole Messages call and return an OpenAI chat.completion object."""
    message = client.messages.create(**kwargs)
    text, calls = [], []
    for block in message.content:
        if block.type == "text":
            text.append(block.text)
        elif block.type == "tool_use":
            calls.append({"id": block.id, "type": "function", "function": {
                "name": names.openai(block.name), "arguments": json.dumps(block.input)}})
    reply = {"role": "assistant", "content": "".join(text) or None}
    if calls:
        reply["tool_calls"] = calls
    return {"id": "chatcmpl-" + uuid.uuid4().hex, "object": "chat.completion",
            "created": int(time.time()), "model": model_label,
            "choices": [{"index": 0, "message": reply,
                         "finish_reason": FINISH.get(message.stop_reason, "stop")}],
            "usage": {"prompt_tokens": message.usage.input_tokens,
                      "completion_tokens": message.usage.output_tokens,
                      "total_tokens": message.usage.input_tokens + message.usage.output_tokens}}
