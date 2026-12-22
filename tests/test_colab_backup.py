import unittest
from operations import colab_backup as b
from cryptography.exceptions import InvalidTag

def doc(path):
    return dict(name=b.ROOT+'/'+path,createTime='2026-12-22T01:00:00Z',updateTime='2026-12-22T01:00:00Z',
                fields={'big':{'integerValue':'9223372036854775807'},'data':{'bytesValue':'AAEC'}})

class Recovery(unittest.TestCase):
    def setUp(self):
        self.queue=[{'collectionIds':['products','orders'],'nextPageToken':'more'},
                    {'collectionIds':['registrations']},{'documents':[doc('products/p')],'nextPageToken':'tail'},
                    {'documents':[doc('products/missing/sub/child')]},{'documents':[doc('orders/o')]},
                    {'documents':[doc('registrations/u')]}]
        self.times=set()

    def call(self,method,url,data):
        self.times.add(data['readTime'])
        if method=='POST':
            self.assertEqual(url,b.BASE+':listCollectionIds')
        else:
            self.assertEqual((method,data['recursive']),('GET','true'))
        return self.queue.pop(0)

    def test_roundtrip(self):
        password=b.secrets.token_hex(24)
        files={}
        def store(name,blob):
            files[name]=blob
            return files[name]
        report=b.backup(self.call,store,password)
        self.assertEqual((len(self.times),report['documents']),(1,4))
        blob=files[report['name']]
        def inspect(db):
            row=db.execute("SELECT raw FROM documents WHERE path='products/missing/sub/child'").fetchone()
            self.assertEqual(b.json.loads(row[0]),doc('products/missing/sub/child'))
        b.recover(blob,password,report['sha256'],inspect)
        with self.assertRaises(InvalidTag):
            b.recover(blob[:-1],password)
        with self.assertRaises(InvalidTag):
            b.recover(blob,password+'x')

    def test_limit(self):
        with self.assertRaisesRegex(ValueError,'read cap'):
            b.capture(self.call,2)

    def test_duplicates(self):
        self.queue[3]['documents']=[doc('products/p')]
        with self.assertRaisesRegex(ValueError,'duplicate'):
            b.capture(self.call)
