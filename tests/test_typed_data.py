"""Typed text is not written to disk, and encrypted features stay readable."""

import json

import pytest
from cryptography.fernet import Fernet


def test_key_category_drops_the_character():
    from app.database import key_category

    assert key_category("a") == "letter"
    assert key_category("7") == "digit"
    assert key_category("@") == "symbol"
    assert key_category(" ") == "space"
    assert key_category("Backspace") == "Backspace"
    assert key_category("MASKED") == "MASKED"


def test_decode_features_reads_plain_and_encrypted():
    from flask import Flask

    from app.database import decode_features

    key = Fernet.generate_key()
    app = Flask(__name__)
    app.config["BACKUP_FERNET"] = key.decode()
    stored = Fernet(key).encrypt(json.dumps({"paste": 2}).encode()).decode()

    with app.app_context():
        assert decode_features(stored) == {"paste": 2}
        assert decode_features('{"paste": 1}') == {"paste": 1}


def test_decode_features_raises_on_unreadable_data():
    from flask import Flask

    from app.database import decode_features

    app = Flask(__name__)
    app.config["BACKUP_FERNET"] = Fernet.generate_key().decode()
    other = Fernet(Fernet.generate_key()).encrypt(b"{}").decode()

    with app.app_context(), pytest.raises(Exception):
        decode_features(other)
