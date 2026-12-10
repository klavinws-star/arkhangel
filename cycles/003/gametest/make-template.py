import gzip, struct, pathlib
def i(n):return struct.pack('>i',n)
def h(n):return struct.pack('>H',n)
def string(s):
    b=s.encode('utf8');return h(len(b))+b
def tag(t,n,b):return bytes([t])+string(n)+b
def li(t,items):return bytes([t])+i(len(items))+b''.join(items)
def compound(tags):return b''.join(tags)+b'\0'
palette=[compound([tag(8,'Name',string('minecraft:air'))])]
blocks=[compound([tag(9,'pos',li(3,[i(x),i(y),i(z)])),tag(3,'state',i(0))]) for x in range(3) for y in range(3) for z in range(3)]
root=compound([tag(3,'DataVersion',i(3955)),tag(9,'size',li(3,[i(3)]*3)),tag(9,'palette',li(10,palette)),tag(9,'blocks',li(10,blocks)),tag(9,'entities',li(10,[]))])
p=pathlib.Path(__file__).parent/'src/main/resources/data/mclab/structure/empty.nbt'
p.write_bytes(gzip.compress(bytes([10])+string('')+root,mtime=0))
assert gzip.decompress(p.read_bytes())==bytes([10])+string('')+root
print('NBT template roundtrip PASS:',p.stat().st_size,'bytes')
