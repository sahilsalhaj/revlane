from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: str
    email: EmailStr
    full_name: str
    role: str
    seller_status: str

    model_config = {"from_attributes": True}


class SellerSignupRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    shop_name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)
    phone_number: str = Field(min_length=6, max_length=32)
    location: str = Field(min_length=2, max_length=120)

    @model_validator(mode="after")
    def passwords_match(self) -> "SellerSignupRequest":
        if self.password != self.confirm_password:
            raise ValueError("Passwords do not match")
        return self


class SellerSignupResponse(BaseModel):
    id: str
    email: EmailStr
    seller_status: str
    message: str
