"""Run with Blender 4.3 -b -P windows/atelier.py -- native/models."""
from pathlib import Path
exec(Path(__file__).with_name("studio.py").read_text(encoding="utf8").split("# Kestrel 09")[0])
paint=finish("Paint 1 Neteam","2077ce",.52,.22)
def loft(rows,m,ex=.48):
    v=[];f=[];n=32
    sp=lambda t:math.copysign(abs(t)**ex,t)
    for y,z,w,h in rows:
        for j in range(n):
            a=2*pi*j/n
            v.append((w*sp(cos(a)),y,z+h*sp(sin(a))))
            i=len(v)-1;k=i+1 if j<n-1 else i-n+1
            if i>=n:f.append((i-n,i,k,k-n))
    f.extend([tuple(range(n)),tuple(reversed(range(len(v)-n,len(v))))])
    raw(v,f,m,True)
# Rear is positive Blender Y, which exports to negative Z.
for i,(kind,h,w,nose,rear,base,tyre) in enumerate([
 ('hyper',1.09,1.04,.47,.69,1.43,.35),('muscle',1.29,1.02,.77,.83,1.36,.36),
 ('utility',1.62,.99,.87,.95,1.31,.4),('truck',1.65,1.02,.95,.96,1.44,.405),
 ('kart',.87,.78,.38,.47,1.14,.29),('service',1.94,.998,.82,1.06,1.43,.38)]):
    l=1.68 if i==4 else 2.24
    rows=[(-l,.36,w*.75,.125),(-l*.94,nose*.69,w*.93,nose*.36),(-base,nose*.71,w,nose*.39),(-.73,.55,w*.96,.36),(.36,.57,w*.96,.375),(base,rear*.64,w,rear*.44),(l*.94,rear*.57,w*.957,rear*.42),(l,rear*.56,w*.84,rear*.32)]
    loft([(y,z if i!=4 else z*.72,a if i!=4 else a*.83,b if i!=4 else b*.72) for y,z,a,b in rows],paint)
    loft([(-l-.04,.19,w*.9,.033),(-base,.21,w*.94,.075),(base,.21,w*.94,.077),(l,.21,w*.94,.06)],carbon)
    if i!=4:
        front=[-.28,-.48,-.68,-.68,0,-.85][i];back=[.59,.79,1.39,.26,0,1.92][i]
        loft([(-1.26,nose*.93,.82,.046),(front,.5*(h+.69),.824,.5*(h-.69)),(back,.5*(h+.7),.87,.5*(h-.7)),(min(l,back+.39),rear,.88,.08)],glass,.55)
        loft([(front-.045,h-.049,.64,.031),(front+.11,h-.028,.727,.061),(back-.07,h-.03,.78,.065),(back+.086,h-.065,.693,.041)],paint)
        for s in (-1,1):
            for a,b in [(front,-1.15),(back,min(l,back+.32)),((front+back)*.5,(front+back)*.5)]:
                rod((s*.714,a,h-.035),(s*.837,b,.795),.039,paint if a!=b else steel)
            cube((s*w,-.69,.916),(.21,.196,.083),carbon,.041)
            cube((s*w,.33,.808),(.036,.216,.055),metal,.017)
            if i==5:
                cube((s*.846,1.01,1.35),(.104,1.95,1.12),white,.046)
                cube((s*.902,1.,1.09),(.011,1.88,.15),orange)
            if i==3:cube((s*.879,1.34,1.01),(.185,1.58,.24),paint,.058)
        if i==3:cube((0,1.31,.994),(1.65,1.48,.11),carbon,.031)
        if i==5:cube((0,2.051,1.33),(1.684,.168,1.125),white,.08)
    else:
        cube((0,.19,.55),(.64,.62,.42),carbon,.17)
        form(0,[(-.226,.972,.027,.1),(-.17,.99,.18,.182),(0,1.,.24,.229),(.18,1.,.161,.172),(.205,1.,.045,.073)],paint)
        cube((0,-.18,1.03),(.392,.142,.136),glass,.062)
    for s in (-1,1):
        for t in (-1,1):
            y=t*base
            if i!=4:
                for j in range(9):
                    a=(j+.5)*pi/9
                    cube((s*w,y+cos(a)*tyre*1.09,tyre*(1+sin(a)*1.09)),(.088,.175,.056),carbon,.02,(a-pi/2,0,0))
        cube((s*w*.943,0,.3),(.123,1.79,.14),carbon,.04)
        cube((s*w*.992,0,.323),(.035,1.62,.018),ice)
        for j in range(3):
            cube((s*(.39+j*.139)*w,l-.018,rear*.747),(.116,.103,.092),ember,.027)
            cube((s*(.443+j*.123)*w,-l+.018,nose*.721),(.118,.18,.067),ice,.025)
        drum((s*.614*w,l,.282),.103,.16,metal)
        drum((s*.614*w,l+.083,.282),.076,.01,black)
        if i==1:
            cube((s*.19,-1.56,.861),(.217,1.01,.043),carbon,.02,(.064,0,0))
    cube((0,l,.416),(.56,.07,.169),black,.018)
    cube((0,-l,.305),(1.02,.11,.178),carbon,.046)
    for j in range(-6,7):cube((j*.066,-l-.056,.303),(.021,.018,.13),steel)
    save("ns_"+kind)
for n in [5,8,12]:
    ax=(0,pi/2,0)
    drum((0,0,0),.956,.658,black,ax,36)
    for s in (-1,1):
        ring((.296*s,0,0),.839,.16,black,ax)
        ring((.386*s,0,0),.684,.056,metal,ax)
        drum((.372*s,0,0),.594,.049,steel,ax)
        drum((.441*s,0,0),.219,.111,metal,ax)
        for j in range(n):
            a=j*2*pi/n
            cube((s*.43,.415*cos(a),.415*sin(a)),(.092,.537,.085),metal,.029,(a+.18,0,0))
    save("rim"+str(n))
# Interchangeable optical assemblies. All dimensions in meters, positive Y points forwards.
for i in range(9):
    count=[1,2,1,1,6,2,1,2,2][i]
    length=[.24,.37,.42,.35,.27,.29,.31,.64,.24][i]
    for k in range(count):
        angle=k*2*pi/count
        x=cos(angle)*(.096 if count>1 else 0);z=.026+sin(angle)*(.096 if count>1 else 0)
        r=[.088,.049,.074,.115,.034,.069,.12,.056,.066][i]
        drum((x,.59+length/2,z),r,length,carbon)
        for j in range(5):
            y=.59+length*(.13+j*.192)
            drum((x,y,z),r*1.11,.012,metal if j%2 else steel)
        ring((x,.6+length,z),r*.94,.007,ice if i%2 else ember)
    for s in (-1,1):
        if i in (0,1,2,6,7):
            foil([(s*.073,.49,.072),(s*.16,.53,.072),(s*.14,.62+length*.45,.059),(s*.065,.6+length,.049)],.017,white)
        if i==5:
            cube((s*.132,.76,.045),(.156,.22,.262),steel,.045)
            for j in range(3):cube((s*.211,.692+.055*j,.044),(.012,.016,.173),ember,.005)
        if i in (3,6):
            for j in range(6):
                a=pi*j/3
                rod((.14*cos(a),.61,.026+.14*sin(a)),(.139*cos(a),.925,.026+.139*sin(a)),.008,metal)
    save("optic"+str(i))
