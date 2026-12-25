"""Synthetic keystroke events with a fixed, repeatable rhythm for tests."""

PHRASE = "the quick brown fox jumps over the lazy dog"


def events(text=PHRASE, stretch=1.0, holds=True, start=1_000.0):
    """One typed sample. ``stretch`` scales every timing to mimic another typist."""
    out = []
    at = start
    for char in text:
        hold = (80 + (ord(char) % 7) * 5) * stretch
        event = {"key": char, "timestamp": round(at, 3), "is_backspace": False}
        if holds:
            event["hold_time"] = round(hold, 3)
        out.append(event)
        at += (150 + (ord(char) % 11) * 12) * stretch
    return out
