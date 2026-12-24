import json, os, shutil, zipfile, io
import cairocffi as cairo
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
K=b'sketchwaresecure'
def cipher(): return Cipher(algorithms.AES(K),modes.CBC(K))
def enc(s):
    b=s.encode(); n=16-len(b)%16; e=cipher().encryptor(); return e.update(b+bytes([n])*n)+e.finalize()
def dec(b):
    d=cipher().decryptor(); x=d.update(b)+d.finalize(); return x[:-x[-1]].decode()
A=os.path.dirname(os.path.abspath(__file__))+'/'
src=zipfile.ZipFile(io.BytesIO(open(A+'PayVerify.swb','rb').read()))
# icon
def icon():
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,512,512); c=cairo.Context(s)
    g=cairo.LinearGradient(0,0,512,512); g.add_color_stop_rgb(0,.19,.18,.51); g.add_color_stop_rgb(1,.31,.27,.9)
    def box(x,y,w,h,r):
        from math import pi
        c.new_sub_path(); c.arc(x+w-r,y+r,r,-pi/2,0); c.arc(x+w-r,y+h-r,r,0,pi/2); c.arc(x+r,y+h-r,r,pi/2,pi); c.arc(x+r,y+r,r,pi,1.5*pi); c.close_path()
    box(0,0,512,512,110); c.set_source(g); c.fill()
    box(146,84,220,344,42); c.set_source_rgb(1,1,1); c.set_line_width(26); c.stroke()
    c.set_line_width(36); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    c.set_source_rgb(.2,.83,.6); c.move_to(196,258); c.line_to(238,300); c.line_to(318,212); c.stroke()
    c.set_source_rgb(1,1,1); c.set_line_width(18); c.move_to(226,384); c.line_to(286,384); c.stroke()
    b=io.BytesIO(); s.write_to_png(b); return b.getvalue()
png=icon(); os.makedirs(A+'build',exist_ok=True); open(A+'build/icon.png','wb').write(png)
project={"custom_icon":True,"sc_ver_code":"3","my_ws_name":"PAYVERIFY","color_accent":-11581723.0,"my_app_name":"PayVerify","sc_ver_name":"1.2","sc_id":"701","color_primary":-11581723.0,"color_control_highlight":-2301441.0,"color_control_normal":-11581723.0,"my_sc_reg_dt":"20261224192000","sketchware_ver":150,"isIconAdaptive":False,"my_sc_pkg_name":"com.payverify.gateway","color_primary_dark":-13555325.0}
lib=[]
for line in dec(src.read('data/library')).split('\n'):
    if line.startswith('{'):
        j=json.loads(line)
        for k in ('appId','data','reserved1','reserved2','reserved3'): j[k]=''
        j['testDevices']=[]; j['useYn']='Y' if j['libType']==1 else 'N'; line=json.dumps(j,separators=(',',':'))
    lib.append(line)
logic='@MainActivity.java_onCreate_initializeLogic\n'+json.dumps({"color":-10701022,"id":"10","nextBlock":-1,"opCode":"addSourceDirectly","parameters":["new Screen(this).show();"],"spec":"add source directly %s.inputOnly","subStack1":-1,"subStack2":-1,"type":" ","typeName":""},separators=(',',':'))+'\n'
manifest='''<receiver
    android:name=".SmsReceiver"
    android:enabled="true"
    android:exported="true"
    android:permission="android.permission.BROADCAST_SMS">
    <intent-filter android:priority="999">
        <action android:name="android.provider.Telephony.SMS_RECEIVED" />
    </intent-filter>
</receiver>

<service
    android:name=".Watch"
    android:exported="false"
    android:foregroundServiceType="dataSync" />

<receiver
    android:name=".BootReceiver"
    android:exported="true">
    <intent-filter>
        <action android:name="android.intent.action.BOOT_COMPLETED" />
        <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
    </intent-filter>
</receiver>

<service
    android:name=".SendJob"
    android:exported="false"
    android:permission="android.permission.BIND_JOB_SERVICE" />
'''
perms=["android.permission.INTERNET","android.permission.ACCESS_NETWORK_STATE","android.permission.RECEIVE_SMS","android.permission.READ_SMS","android.permission.RECEIVE_BOOT_COMPLETED","android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS","android.permission.FOREGROUND_SERVICE","android.permission.FOREGROUND_SERVICE_DATA_SYNC","android.permission.SYSTEM_ALERT_WINDOW","android.permission.POST_NOTIFICATIONS"]
files={}
for i in src.infolist():
    n=i.filename
    if n.startswith('data/files/assets/') or n.startswith('data/files/java/'): continue
    files[n]=b'' if n.endswith('/') else src.read(n)
files['project']=enc(json.dumps(project,separators=(',',':')))
files['data/library']=enc('\n'.join(lib))
files['data/logic']=enc(logic)
files['data/permission']=json.dumps(perms,separators=(',',':')).encode()
files['data/Injection/androidmanifest/app_components.txt']=manifest.encode()
for f in ('Gate','SmsReceiver','SendJob','Screen','Watch','BootReceiver'): files[f'data/files/java/{f}.java']=open(A+f'java/{f}.java','rb').read()
files['data/files/assets/index.html']=open(A+'assets/index.html','rb').read()
for n in list(files):
    if n.endswith('.png'): files[n]=png
with zipfile.ZipFile(A+'PayVerify.swb','w',zipfile.ZIP_DEFLATED) as z:
    for n,b in files.items(): z.writestr(n,b)
# read it back
z=zipfile.ZipFile(A+'PayVerify.swb'); print(z.testzip()); 
for n in z.namelist(): print(' ',n,z.getinfo(n).file_size)
for n in ('project','data/file','data/library','data/view','data/logic','data/resource'): print('==',n); print(dec(z.read(n))[:300])
all_=b''.join(z.read(n) for n in z.namelist())+''.join(dec(z.read(n)) for n in ('project','data/file','data/library','data/view','data/logic','data/resource')).encode()
print('old secrets left:', [w for w in (b'lonewolf',b'AIzaSy',b'elite',b'Elite',b'transaction.bot') if w in all_])
