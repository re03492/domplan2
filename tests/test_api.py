import os, tempfile
from pathlib import Path
os.environ['DATABASE_URL']='sqlite:///'+str(Path(tempfile.mkdtemp())/'test.db')
os.environ['JWT_SECRET']='test-only-secret-not-for-production-123456789'
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from main import app
from database import Session
from models import User
from sqlalchemy import select

def test_auth_and_ownership():
    command.upgrade(Config('alembic.ini'),'head')
    c=TestClient(app)
    a={'email':'alice@example.com','password':'strongpassword'}
    b={'email':'bob@example.com','password':'anotherpassword'}
    assert c.post('/auth/register',json=a).status_code==201
    assert c.post('/auth/register',json=a).status_code==409
    assert c.post('/auth/register',json=b).status_code==201
    assert c.post('/auth/register',json={'email':'bad','password':'x'}).status_code==422
    assert c.post('/auth/login',json={**a,'password':'wrongpassword'}).status_code==401
    with Session() as db:
        assert db.scalar(select(User).where(User.email==a['email'])).password_hash!=a['password']
    def headers(user):
        r=c.post('/auth/login',json=user); assert r.status_code==200
        return {'Authorization':'Bearer '+r.json()['access_token']}
    ha,hb=headers(a),headers(b)
    assert c.get('/api/expenses').status_code==401
    assert c.get('/api/expenses',headers={'Authorization':'Bearer fake'}).status_code==401
    assert c.get('/auth/me',headers=ha).json()['email']==a['email']
    d={'title':'Paint','category':'Материалы','amount':5000,'date':'2026-11-27T00:00:00'}
    r=c.post('/api/expenses',headers=ha,json=d); assert r.status_code==201
    url='/api/expenses/'+r.json()['id']
    assert c.get('/api/expenses',headers=hb).json()==[]
    assert c.put(url,headers=hb,json=d).status_code==404
    assert c.delete(url,headers=hb).status_code==404
    assert c.put(url,headers=ha,json={**d,'amount':6000}).json()['amount']==6000
    assert c.delete(url,headers=ha).status_code==204
    assert c.get('/api/expenses',headers=ha).json()==[]
    assert c.post('/api/expenses',headers=ha,json={**d,'amount':-1}).status_code==422
    for kind,body in [('budget',{'amount':10000}),('requests',{'company':'A','description':'Paint','amount':500}),('offers',{'material':'paint','store':'A','pack':2,'price':20,'delivery':0})]:
        r=c.post('/api/'+kind,headers=ha,json=body); assert r.status_code==201
        assert c.get('/api/'+kind,headers=hb).json()==[]
        assert c.delete('/api/'+kind+'/'+r.json()['id'],headers=hb).status_code==404
