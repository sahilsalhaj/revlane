from pydantic import BaseModel, EmailStr, Field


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
    shop_name: str = Field(min_length=2, max_length=160)
    email: EmailStr
    phone_number: str = Field(min_length=6, max_length=32)
    location: str = Field(min_length=2, max_length=120)


class SellerSignupResponse(BaseModel):
    id: str
    email: EmailStr
    seller_status: str
    message: str
