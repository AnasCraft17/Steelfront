# Pose the CC0 "Low Poly Modern Soldier (rigged)" (erik90mx) seated, as a tank crewman, and export one static mesh.
# Usage: bpyenv/bin/python -I tools/build_crewman.py -- "Low Poly Modern Soilder by erik90mx.blend" crewman_raw.glb 0.2
#        gltf-transform meshopt crewman_raw.glb assets/models/crewman.glb
# Source (CC0): https://opengameart.org/content/low-poly-modern-soldier-rigged
import bpy, sys, math, mathutils
args = sys.argv[sys.argv.index('--')+1:]; SRC, OUT = args[0], args[1]
bpy.ops.wm.open_mainfile(filepath=SRC)
A = bpy.data.objects['Esqueleto Univers.000']
for pb in A.pose.bones:
    for c in list(pb.constraints): pb.constraints.remove(c)
    pb.matrix_basis = mathutils.Matrix.Identity(4)
bpy.context.view_layer.update()
def rot(name, axis, deg, pivot='head'):
    pb = A.pose.bones[name]; h = pb.head.copy() if pivot == 'head' else pb.tail.copy()
    R = mathutils.Matrix.Translation(h) @ mathutils.Matrix.Rotation(math.radians(deg), 4, axis) @ mathutils.Matrix.Translation(-h)
    pb.matrix = R @ pb.matrix; bpy.context.view_layer.update()
def curl(name, deg):
    # bend a finger joint about its own sideways axis (child joints follow)
    pb = A.pose.bones[name]; ax = (pb.matrix.to_3x3() @ mathutils.Vector((1, 0, 0))).normalized(); h = pb.head.copy()
    pb.matrix = mathutils.Matrix.Translation(h) @ mathutils.Matrix.Rotation(math.radians(deg), 4, ax) @ mathutils.Matrix.Translation(-h) @ pb.matrix
    bpy.context.view_layer.update()
P = dict(a.split('=') for a in args[3:])  # optional overrides for tuning: key=degrees
g = lambda k, d: float(P.get(k, d))
for s, sx in (('R', 1), ('L', -1)):
    rot('Muslo.' + s, 'X', -88)                  # thighs forward (seated)
    rot('Espinilla.' + s, 'X', 82)               # shins down
    rot('Brazo.' + s, 'Y', g('down', 80) * sx)   # upper arms down from the T-pose, close to the body
    rot('Brazo.' + s, 'X', g('fwd', -12))        # ... and slightly forward
    rot('Brazo.' + s, 'Z', g('in', 0) * sx)     # (optional extra tuck)
    rot('Antebrazo.' + s, 'Z', g('fin', 26) * sx)  # forearms a little inward ...
    rot('Antebrazo.' + s, 'X', g('fup', -78))     # ... and bent forward at the elbow: fists on the control handles at belly height
    for f in range(1, 5):                        # fingers closed around the grips
        for j in range(1, 4): curl(f'dedo{f},{j}.{s}', g('curl', 70) * sx)
    for j in range(1, 4): curl(f'dedo5,{j}.{s}', g('thumb', 50) * sx)
rot('Costillas', 'X', -8); rot('Cabeza', 'X', 6)

keep = [o for o in bpy.context.view_layer.objects if o.type == 'MESH' and o.parent == A and not o.hide_get() and o.name not in ('Plane.006', 'Cube.001', 'Cube.002', 'Plane.005', 'Granada3C', 'Granada3C.001', 'Soldado.003')]
print('KEEP', [o.name for o in keep])
# bake the pose into plain meshes, merge them, and thin the mesh out (it is drawn ~1 m tall in an x-ray view)
import bmesh
dg = bpy.context.evaluated_depsgraph_get(); parts = []
for o in keep:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); me.transform(o.matrix_world); parts.append(me)
bm = bmesh.new()
for me in parts: bm.from_mesh(me)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
out = bpy.data.meshes.new('crewman'); bm.to_mesh(out); bm.free()
ob = bpy.data.objects.new('crewman', out); bpy.context.scene.collection.objects.link(ob)
for p in out.polygons: p.use_smooth = False
md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = float(args[2]) if len(args) > 2 else 0.2
bpy.context.view_layer.objects.active = ob
with bpy.context.temp_override(object=ob, active_object=ob): bpy.ops.object.modifier_apply(modifier='d')
print('TRIS', sum(len(p.vertices) - 2 for p in out.polygons))
out.materials.clear()
keep = [ob]
for o in bpy.data.objects: o.select_set(o in keep)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=True, export_animations=False, export_skins=False, export_cameras=False, export_lights=False)
