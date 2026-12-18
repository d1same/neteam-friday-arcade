"""Blender 4.3 in background mode. Exports Neteam's original vehicle kit."""
import bpy, math, os, sys
from math import pi, sin, cos
from mathutils import Vector
out = sys.argv[sys.argv.index('--')+1]
os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
def finish(name, rgb, metal=.3, rough=.34, emit=0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    c=[(int(rgb[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1.]
    p.inputs['Base Color'].default_value=c
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    if emit:
        p.inputs['Emission Color'].default_value=c
        p.inputs['Emission Strength'].default_value=emit
    return m
carbon=finish('Graphite','1a202b',.33,.46)
black=finish('Rubber','0d1016',.08,.72)
metal=finish('Titanium','788a9d',.78,.28)
steel=finish('Forged','394450',.76,.34)
white=finish('Ceramic','d6e0e7',.48,.25)
orange=finish('Livery','ff5628',.38,.28)
glass=finish('Indigo glass','14344a',.72,.13)
ice=finish('Flight light','55eaff',.08,.27,3)
ember=finish('Warning','ff4113',.18,.23,4)
warm=finish('Cabin','ffd199',.08,.3,1.65)
def add(o,m):
    o.data.materials.append(m)
    return o
def raw(v,f,m,smooth=False):
    mesh=bpy.data.meshes.new('Hull')
    mesh.from_pydata(v,[],f)
    mesh.update()
    o=bpy.data.objects.new('shell',mesh)
    bpy.context.collection.objects.link(o)
    if smooth:
        for p in mesh.polygons:p.use_smooth=True
    return add(o,m)
def cube(loc,d,m,b=.0,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object
    o.dimensions=d
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler=rot
    if b:
        mod=o.modifiers.new('machined edge','BEVEL')
        mod.width=b
        mod.segments=3
        mod.harden_normals=True
    return add(o,m)
def drum(pos,r,d,m,rot=(pi/2,0,0),n=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=d,location=pos,rotation=rot)
    return add(bpy.context.object,m)
def ring(pos,r,w,m,rot=(pi/2,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=10,major_radius=r,minor_radius=w,location=pos,rotation=rot)
    return add(bpy.context.object,m)
def rod(a,b,r,m):
    a,b=Vector(a),Vector(b)
    drum((a+b)/2,r,(b-a).length,m,(b-a).to_track_quat('Z','Y').to_euler(),12)
def form(x,rows,m,n=24):
    # Cross-sections run aft to nose. Each ring sets height and lateral radius.
    v=[]; f=[]
    for j,(y,z,w,h) in enumerate(rows):
        for k in range(n):
            a=k*2*pi/n
            v.append((x+w*cos(a),y,z+h*sin(a)))
            i=j*n+k
            l=j*n+(k+1)%n
            if j:f.append((i-n,i,l,l-n))
    f.extend([tuple(range(n)),tuple(reversed(range(len(v)-n,len(v))))])
    return raw(v,f,m,True)
def foil(points,h,m):
    n=len(points)
    if sum(p[0]*q[1]-p[1]*q[0] for p,q in zip(points,points[1:]+points[:1]))<0:points=points[::-1]
    return raw([(x,y,z+d) for d in (-h,h) for x,y,z in points],
        [tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],m)
def save(name):
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    o=bpy.context.object
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    o.name=name
    bpy.ops.export_scene.gltf(filepath=os.path.join(out,name+'.glb'),export_format='GLB',export_yup=True,export_animations=False)
    bpy.ops.object.delete()

# Kestrel 09, a swept lifting body with a split engine deck.
form(0,[(-2.32,.08,.38,.17),(-1.64,.08,.81,.46),(-.42,.12,1.04,.48),(.84,.08,.71,.48),(2.35,0,.37,.28),(3.48,-.11,.024,.025)],white)
form(0,[(-1.76,.42,.19,.07),(-.23,.52,.45,.22),(.23,.51,.44,.31),(1.14,.43,.35,.29),(1.94,.28,.16,.11),(2.26,.21,.04,.02)],glass)
form(0,[(-2.48,.13,.15,.14),(-1.62,.49,.22,.12),(-.53,.68,.22,.065),(-.24,.71,.11,.04)],carbon)
for s in [-1,1]:
    def wing(coords,thick,m):foil([(s*x,y,z) for x,y,z in coords],thick,m)
    wing([(.55,1.69,0),(3.32,-1.38,.18),(3.24,-1.9,.17),(1.3,-1.48,.02),(.45,-1.86,.01)],.072,steel)
    wing([(.63,1.62,.095),(3.29,-1.38,.27),(3.25,-1.52,.27),(1.41,-1.19,.15),(.62,-.54,.1)],.037,white)
    wing([(1.58,.64,.22),(2.14,.05,.25),(2.4,-1.4,.28),(2.02,-1.33,.26)],.017,orange)
    wing([(2.84,-.89,.275),(3.29,-1.38,.31),(3.26,-1.77,.3),(3.02,-1.51,.32)],.023,carbon)
    wing([(.58,-1.48,.08),(1.03,-1.12,.12),(2.16,-2.49,.22),(.58,-2.09,.1)],.06,white)
    wing([(1.06,-.68,.49),(1.48,-1.78,1.24),(1.57,-2.28,1.3),(1.14,-2.09,.33)],.046,steel)
    rod((1.48*s,-1.78,1.24),(1.57*s,-2.28,1.3),.043,orange)
    rod((3.23*s,-1.95,.26),(3.23*s,-1.11,.26),.064,ice if s==1 else ember)
    form(.92*s,[(-2.36,.19,.33,.32),(-2.08,.19,.43,.45),(-1.17,.19,.49,.5),(-.04,.12,.43,.36),(1.3,-.04,.17,.16),(1.56,-.07,.04,.05)],carbon)
    form(.92*s,[(-1.74,.35,.36,.23),(-1.08,.4,.42,.32),(.27,.29,.31,.17),(1.04,.12,.094,.02)],white)
    for j in range(7):
        cube((s*.92,-1.51+j*.14,.718-.045*abs(j-3)),(.42,.058,.028),steel,.012)
    for j in range(3):
        ring((.92*s,-2.12-j*.126,.19),.4-j*.024,.042,metal if j!=1 else orange)
    drum((.92*s,-2.42,.19),.33,.1,black)
    ring((.92*s,-2.48,.19),.234,.038,ice)
    drum((.92*s,-2.5,.19),.13,.024,ice)
    rod((s*.44,-.43,.56),(s*.31,1.12,.54),.022,orange)
    for k in range(3):cube((s*(1.62+.22*k),-1.49-.045*k,.16),(.16,.045,.05),ice)
save('kestrel')

# Driver's cockpit. Camera at origin looking along +Y.
cube((0,.81,-.53),(2.32,.68,.57),carbon,.125)
cube((0,.5,-.465),(.84,.26,.33),steel,.092)
cube((0,.365,-.452),(.74,.033,.253),black,.015)
for s in [-1,1]:
    rod((s*.91,.93,-.33),(s*.55,.04,.52),.075,carbon)
    rod((s*.855,.95,-.33),(s*.493,.08,.52),.009,metal)
    cube((s*.695,.535,-.439),(.525,.088,.2),black,.041)
    cube((s*.695,.478,-.327),(.54,.02,.008),ice,.002)
    for j in range(7):
        cube((s*(.536+.043*j),.481,-.43),(.018,.03,.105),steel,.006,(0,.28*s,0))
    for j in range(6):
        cube((s*(.184+j*.021),.343,-.392),(.014,.007,.014),ice if j<4 else ember)
cube((0,.27,.37),(1.45,.69,.096),carbon,.034)
for j in range(17):
    cube(((j-8)*.015,.34,-.366),(.011,.009,.007),ember if j>13 else warm)
save('cockpit')
ring((0,0,0),.193,.022,black)
ring((0,-.004,0),.173,.005,steel)
cube((0,0,0),(.153,.075,.114),carbon,.035)
drum((0,-.044,0),.04,.008,metal)
drum((0,-.051,0),.034,.008,carbon)
cube((0,-.058,0),(.026,.004,.006),orange)
for s in [-1,1]:
    rod((s*.05,0,0),(s*.186,0,.015),.021,steel)
    rod((s*.047,0,-.036),(s*.06,0,-.18),.014,metal)
    cube((s*.12,-.014,.004),(.071,.04,.064),carbon,.015)
    for j in range(3):drum((s*(.099+.019*j),-.036,.007),.006,.003,ice if j else ember,n=12)
cube((0,-.001,.192),(.017,.047,.042),orange,.006)
save('wheel')
# Articulated elevated rail cars, lit windows and inset sliding doors.
cube((0,0,0),(2.94,13.4,3.06),steel,.39)
cube((0,0,.28),(3.04,13.12,2.38),white,.31)
for s in [-1,1]:
    cube((1.52*s,0,.37),(.05,12.58,1.32),carbon,.02)
    for j in range(9):
        y=(j-4)*1.34
        if j in [1,7]:
            cube((s*1.56,y,-.12),(.07,1.28,2.39),orange,.028)
            for t in [-1,1]:cube((s*1.61,y+t*.284,.44),(.04,.48,.89),glass,.015)
        else:cube((s*1.56,y,.36),(.045,1.2,.96),warm,.02)
    cube((s*1.52,0,-.66),(.042,12.38,.085),ice)
    cube((0,s*6.7,.4),(2.14,.07,1.19),glass,.03)
    for t in [-1,1]:cube((t*.88,s*6.72,-.52),(.47,.09,.12),ember if s<0 else warm,.04)
save('metro')
