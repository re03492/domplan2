import os, re, hashlib, hmac, secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal
import jwt
from fastapi import FastAPI, Depends, HTTPException, Response
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator, ConfigDict
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from database import get_db
from models import User, Resource
SECRET = os.environ.get('JWT_SECRET','')
if len(SECRET) < 32 or SECRET.startswith('replace_with_'):
    raise RuntimeError('Set a random JWT_SECRET of at least 32 characters in .env')
app = FastAPI(title='ДомПлан API')
bearer = HTTPBearer(auto_error=False)
class Credentials(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(min_length=8,max_length=128)
    @field_validator('email')
    @classmethod
    def email_valid(cls, v):
        v = v.strip().lower()
        if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',v): raise ValueError('Invalid email')
        return v

def hash_password(password, salt=None):
    salt = salt or secrets.token_hex(16)
    return salt + ':' + hashlib.pbkdf2_hmac('sha256',password.encode(),bytes.fromhex(salt),600000).hex()
def unauthorized(): return HTTPException(401,'Invalid or missing credentials',headers={'WWW-Authenticate':'Bearer'})
def current_user(token: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    if not token: raise unauthorized()
    try:
        claims = jwt.decode(token.credentials,SECRET,algorithms=['HS256'],options={'require':['exp','sub']})
        user = db.get(User,int(claims['sub']))
    except (jwt.InvalidTokenError,ValueError,TypeError): raise unauthorized()
    if not user: raise unauthorized()
    return user
@app.post('/auth/register',status_code=201)
def register(body: Credentials, db: Session = Depends(get_db)):
    user = User(email=body.email,password_hash=hash_password(body.password))
    db.add(user)
    try: db.commit()
    except IntegrityError:
        db.rollback(); raise HTTPException(409,'Email already registered')
    return {'id':user.id,'email':user.email}
@app.post('/auth/login')
def login(body: Credentials, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email==body.email))
    stored = user.password_hash if user else '0'*32+':'+ '0'*64
    if not hmac.compare_digest(stored,hash_password(body.password,stored.split(':')[0])) or not user: raise unauthorized()
    return {'access_token':jwt.encode({'sub':str(user.id),'exp':datetime.now(timezone.utc)+timedelta(hours=1)},SECRET,algorithm='HS256'),'token_type':'bearer'}
@app.get('/auth/me')
def me(user: User = Depends(current_user)): return {'id':user.id,'email':user.email}
class Expense(BaseModel):
    model_config = ConfigDict(extra='forbid',str_strip_whitespace=True)
    title: str = Field(min_length=1,max_length=150)
    category: Literal['Жильё','Ремонт','Материалы','Мебель','Другое']
    amount: int = Field(gt=0,le=1000000000)
    date: datetime | None = None
class Budget(BaseModel):
    amount: int = Field(ge=0,le=1000000000)
class Repair(BaseModel):
    company: str = Field(min_length=1,max_length=100)
    description: str = Field(min_length=1,max_length=1000)
    amount: int = Field(gt=0,le=1000000000)
class Offer(BaseModel):
    material: Literal['laminate','paint','tile']
    store: str = Field(min_length=1,max_length=80)
    pack: float = Field(ge=.01,le=100000)
    price: float = Field(gt=0,le=1000000000)
    delivery: float = Field(ge=0,le=1000000000)
    url: str = Field(default='',max_length=2000)
Kind = Literal['expenses','requests','offers','budget']
SCHEMAS = {'expenses':Expense,'requests':Repair,'offers':Offer,'budget':Budget}
from pydantic import ValidationError

def validate(kind,data):
    try: return SCHEMAS[kind].model_validate(data).model_dump(mode='json')
    except ValidationError as e: raise HTTPException(422,str(e))
def serialize(row): return {**row.data,'id':str(row.id)}
def owned(db,user,kind,id):
    row = db.get(Resource,id)
    if not row or row.kind != kind or row.owner_id != user.id: raise HTTPException(404,'Resource not found')
    return row
@app.get('/api/{kind}')
def listing(kind:Kind,user:User=Depends(current_user),db:Session=Depends(get_db)):
    return [serialize(r) for r in db.scalars(select(Resource).where(Resource.owner_id==user.id,Resource.kind==kind).order_by(Resource.id.desc()))]
@app.post('/api/{kind}',status_code=201)
def create(kind:Kind,data:dict,user:User=Depends(current_user),db:Session=Depends(get_db)):
    row=Resource(owner_id=user.id,kind=kind,data=validate(kind,data)); db.add(row); db.commit(); return serialize(row)
@app.put('/api/{kind}/{id}')
def update(kind:Kind,id:int,data:dict,user:User=Depends(current_user),db:Session=Depends(get_db)):
    row=owned(db,user,kind,id); row.data=validate(kind,data); db.commit(); return serialize(row)
@app.delete('/api/{kind}/{id}',status_code=204)
def delete(kind:Kind,id:int,user:User=Depends(current_user),db:Session=Depends(get_db)):
    db.delete(owned(db,user,kind,id)); db.commit(); return Response(status_code=204)
app.mount('/',StaticFiles(directory=Path(__file__).parent/'frontend',html=True),name='frontend')
