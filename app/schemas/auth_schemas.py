import re
from typing import Annotated, List, Optional

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)


class RegisterSchema(BaseModel):
    username: Annotated[str, StringConstraints(min_length=3, max_length=50)]
    email: EmailStr
    password: Annotated[str, StringConstraints(min_length=8)]

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if not re.search(r"[a-z]", v):
            raise ValueError("Password must contain a lowercase letter")
        if not re.search(r"[A-Z]", v):
            raise ValueError("Password must contain an uppercase letter")
        if not re.search(r"\d", v):
            raise ValueError("Password must contain a digit")
        if not re.search(r"[@$!%*?&]", v):
            raise ValueError("Password must contain a special character")
        return v


class LoginSchema(BaseModel):
    """Phase 1: Credentials only — no behavioral data yet."""

    username: str
    password: str
    device_id: str = ""


class LoginVerifySchema(BaseModel):
    """Phase 2: Behavioral verification with typing challenge."""

    challenge_token: str
    typed_text: str = ""
    behavioral_data: dict = {}
    keystroke_profile: dict = {}


class RecoverySample(BaseModel):
    """One typed prompt together with the timing captured while typing it."""

    typed_text: str = Field(min_length=10, max_length=300)
    behavioral_data: dict


class AccountRecoveryVerifySchema(BaseModel):
    """Account recovery: re-verify identity via three separate typing samples."""

    recovery_token: str
    samples: List[RecoverySample] = Field(min_length=3, max_length=3)

    @model_validator(mode="after")
    def require_distinct_samples(self) -> "AccountRecoveryVerifySchema":
        if len({s.typed_text for s in self.samples}) != len(self.samples):
            raise ValueError("Each sample must be a different prompt")
        timings = {
            str(s.behavioral_data.get("keystroke_events")) for s in self.samples
        }
        if len(timings) != len(self.samples):
            raise ValueError("Each sample needs its own typing data")
        return self


class ForgotPasswordSchema(BaseModel):
    username: Optional[str] = None
    email: Optional[EmailStr] = None

    @model_validator(mode="after")
    def require_at_least_one(self) -> "ForgotPasswordSchema":
        if not self.username and not self.email:
            raise ValueError("Must provide at least one of 'username' or 'email'")
        return self


class ResetPasswordSchema(BaseModel):
    token: str
    new_password: Annotated[str, StringConstraints(min_length=8)]

    @field_validator("new_password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if not re.search(r"[a-z]", v):
            raise ValueError("Password must contain a lowercase letter")
        if not re.search(r"[A-Z]", v):
            raise ValueError("Password must contain an uppercase letter")
        if not re.search(r"\d", v):
            raise ValueError("Password must contain a digit")
        if not re.search(r"[@$!%*?&]", v):
            raise ValueError("Password must contain a special character")
        return v


class MFAVerifySchema(BaseModel):
    session_id: str
    otp: Annotated[str, StringConstraints(min_length=6, max_length=6)]


class VerifyEmailSchema(BaseModel):
    token: Optional[str] = None
    code: Optional[str] = None
    user_id: Optional[int] = None
