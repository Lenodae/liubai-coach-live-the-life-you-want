"""Run with python3 -B tests/SkillTree/deepseek_test.py. No external requests."""
import json
import io
import importlib.util
from http.client import HTTPConnection
from pathlib import Path
from threading import Thread
import unittest
from unittest.mock import patch

path = Path(__file__).resolve().parents[2] / 'prototypes' / 'SkillTree' / 'ai' / 'deepseek.py'
spec = importlib.util.spec_from_file_location('relay', path)
relay = importlib.util.module_from_spec(spec)
spec.loader.exec_module(relay)


class RelayTest(unittest.TestCase):
    def test_payload(self):
        sample = {'action':'usage', 'names':['制作表格'], 'count':1, 'entries':['不应发送']}
        request = relay.payload(sample)
        self.assertNotIn('不应发送', str(request))
        self.assertEqual(json.loads(request['messages'][1]['content']), sample['names'])
        for change in [{'action':'expand'}, {'count':6}, {'count':0}, {'names':['']}, {'action':'other'}]:
            with self.assertRaises(ValueError):
                relay.payload({**sample, **change})

    def test_loopback(self):
        with relay.HTTPServer(('127.0.0.1',0), relay.Handler) as server:
            server.token = 'test-only'
            server.key = 'fake'
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            self.addCleanup(server.shutdown)
            def send(method, origin='null', token='test-only'):
                connection = HTTPConnection('127.0.0.1', server.server_port, timeout=3)
                body = json.dumps({'action':'expand','names':['绘图','汇报'],'count':1})
                connection.request(method, '/skills', body, {'Origin':origin,'X-Skill-Token':token})
                response = connection.getresponse()
                status, data = response.status, json.load(response)
                connection.close()
                return status, data
            with patch.object(relay, 'build_opener') as opener:
                self.assertEqual(send('OPTIONS')[0],200)
                self.assertEqual(send('POST',origin='https://example.org')[0],403)
                self.assertEqual(send('POST',token='wrong')[0],403)
                opener.assert_not_called()
                item = {'name':'做简报','usage':'汇报关键变化'}
                content = json.dumps({'items':[item,item]})
                response = {'choices':[{'message':{'content':content}}]}
                opener.return_value.open.return_value = io.BytesIO(json.dumps(response).encode())
                self.assertEqual(send('POST'),(200,{'items':[item]}))
                req=opener.return_value.open.call_args[0][0]
                self.assertEqual(req.full_url, relay.ENDPOINT)
                self.assertEqual(req.headers['Authorization'], 'Bearer fake')
            server.shutdown()
            thread.join(2)


if __name__ == '__main__':
    unittest.main()
