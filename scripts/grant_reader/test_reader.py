import asyncio,json,tempfile,unittest,sqlite3,concurrent.futures
from pathlib import Path
from contextlib import closing
from unittest.mock import patch
import reader as r
class Test(unittest.TestCase):
 def setUp(self):
    t=tempfile.TemporaryDirectory()
    self.addCleanup(t.cleanup)
    r.DB=Path(t.name)/'test'
    r.init()
 def test_budget(self):
    ip='::1'
    self.assertIsNone(r.reserve(ip,0))
    self.assertEqual(r.reserve('::2',1),'visitor')
    self.assertIsNone(r.reserve(ip,61))
    self.assertIsNone(r.reserve(ip,122))
    self.assertEqual(r.reserve(ip,183),'visitor')
    self.assertIsNone(r.reserve(ip,86524))
    with closing(sqlite3.connect(r.DB)) as c, c:
        c.execute('DELETE FROM budget')
        c.executemany('INSERT INTO budget VALUES(?,?)',[(1,b'')]*299)
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        self.assertEqual(list(ex.map(lambda i:r.reserve('1.1.1.'+str(i),99999),range(6))).count(None),1)
    self.assertIsNone(r.reserve(ip,32*86400))
    r.DB.unlink()
    with self.assertRaises(sqlite3.OperationalError):r.reserve(ip,123)
 def test_validation(self):
    for date in ['접수 마감 2026. 3. 15. 18:00까지','2026.03.02-2026.03.31']:
        r.payload(r.encode(dict(confirmed=True,lines=[date])))
    for text in ['문의 010·1234·5678','문의 010ㅡ1234ㅡ5678','문의 010–1234–5678','test','010-1234-5678 주소 테스트','abc@example.com 주소 테스트','줄구분 문자 포함\n공고문','글'*2001]:
        with self.assertRaises(ValueError):r.payload(r.encode({'lines':[text],'confirmed':True}))
    for row in [[0],[2],[1,1],[True],[-1],['1']]:
        with self.assertRaises(ValueError):r.parse(dict(model=r.MODEL,stop_reason='end_turn',content=[dict(type='text',text=json.dumps([row,[],[],[],[]]))]),1)
 def test_http(self):
    scope=dict(client=['100.81.72.111',1],method='POST',path=r.ROUTE,query_string=b'',headers=[(b'origin',r.SITE.encode()),(b'cf-connecting-ip',b'1.2.3.4'),(b'content-type',b'application/json')])
    async def recv():return dict(type='http.request',body=r.encode(dict(confirmed=True,lines=['정산은 종료일로부터 한 달 이내'])))
    def status(**kw):return asyncio.run(r.handle({**scope,**kw},recv))[0]
    with patch.object(r,'invoke',side_effect=TimeoutError) as call:
        self.assertEqual(status(client=['127.0.0.1',1]),403)
        self.assertEqual(status(headers=[]),403)
        self.assertEqual(status(method='OPTIONS'),200)
        self.assertEqual(status(),503)
        self.assertEqual(status(),429)
        self.assertEqual(call.call_count,1)
    scope['headers'][1]=(b'cf-connecting-ip',b'1.2.3.5')
    with patch.object(r,'invoke',return_value=[[],[1],[],[],[]]):self.assertEqual(status(),200)
if __name__=='__main__':unittest.main()
