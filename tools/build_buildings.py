# tools/build_buildings.py — builds assets/models/buildings.glb from CC0 OpenGameArt building packs (see README credits).
# usage:  blender -b -P tools/build_buildings.py -- <dir with the unpacked packs> <raw out.glb>
#         (or a Python with the `bpy` module: python build_buildings.py -- <dir> <out.glb>)
#         batch 2 sources (family houses, town house, shed, stucco house, Soviet garage, Moscow clinic) in a third dir: -- <dir> <out.glb> <dir2>
# then:   gltf-transform dedup raw.glb a.glb && gltf-transform prune a.glb b.glb && gltf-transform resize b.glb c.glb --width 512 --height 512 \
#         && gltf-transform jpeg c.glb d.glb --quality 78 && gltf-transform meshopt d.glb assets/models/buildings.glb
# Combine the chosen CC0 building models into one GLB: one root node per type (named by its key), metres, Y-up on export.
import bpy, sys, os, re, mathutils
D = sys.argv[sys.argv.index('--')+1]; OUT = sys.argv[sys.argv.index('--')+2]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
norm = lambda s: re.sub(r'[^a-z0-9]', '', re.sub(r'\.(jpg|png|jpeg)', '', re.sub(r'\.\d{3}$', '', s.lower())))
def append(blend, names=None, images=False):
    with bpy.data.libraries.load(blend, link=False) as (src, dst):
        dst.objects = [n for n in src.objects if names is None or n in names]
        if images: dst.images = list(src.images)
    objs = [o for o in dst.objects if o is not None and o.type == 'MESH']
    for o in objs: sc.collection.objects.link(o)
    return objs
def simple_mat(m, img):
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); bs = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bs.inputs['Roughness'].default_value = 0.92; bs.inputs['Metallic'].default_value = 0.0
    nt.links.new(bs.outputs['BSDF'], out.inputs['Surface'])
    if img: tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; nt.links.new(tx.outputs['Color'], bs.inputs['Base Color'])
def group(key, objs, scale=1.0, drop=(), dec=0):
    objs = [o for o in objs if not any(d in o.name for d in drop)]
    for i, o in enumerate(objs):
        o.name = f'{key}__{i}'
        if o.data.users > 1: o.data = o.data.copy()
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if dec and tris > 220: # lighter: trims, frames, stones and chimneys lose detail nobody sees from a tank
            md = o.modifiers.new('dec', 'DECIMATE'); md.ratio = dec; md.use_collapse_triangulate = True
            bpy.context.view_layer.objects.active = o
            with bpy.context.temp_override(object=o, active_object=o): bpy.ops.object.modifier_apply(modifier='dec')
    root = bpy.data.objects.new(key, None); sc.collection.objects.link(root)
    bpy.context.view_layer.update()
    mws = {o: o.matrix_world.copy() for o in objs}
    for o in objs: o.parent = None
    for o in objs: o.matrix_world = mathutils.Matrix.Scale(scale, 4) @ mws[o]
    bpy.context.view_layer.update()
    # centre the footprint on the origin, base at 0
    mn = [1e9]*3; mx = [-1e9]*3
    for o in objs:
        for c in o.bound_box:
            v = o.matrix_world @ mathutils.Vector(c)
            for i in range(3): mn[i] = min(mn[i], v[i]); mx[i] = max(mx[i], v[i])
    off = mathutils.Matrix.Translation((-(mn[0]+mx[0])/2, -(mn[1]+mx[1])/2, -mn[2]))
    for o in objs: o.matrix_world = off @ o.matrix_world
    bpy.context.view_layer.update()
    for o in objs: mw = o.matrix_world.copy(); o.parent = root; o.matrix_world = mw
    print('TYPE', key, len(objs), 'size', [round(mx[i]-mn[i], 1) for i in range(3)])
    return root
# ---- half-timbered houses (Daniel Andersson): old Blender Internal materials, map by name ----
ALIAS = {'greybrick2': 'greybricks2', 'brick': 'greybricks', 'logedgeweathered': 'treelogedgeweathered', 'plaster': 'plasterlarge', 'windowblue2': 'windowsblue2'}
for k, f in [('house-a', 'x_75519_House1Upload_blend/House1Upload.blend'), ('house-b', 'x_75861_House2_1Upload_blend/House2_1Upload.blend'), ('house-c', 'x_75862_House3Upload_blend/House3Upload.blend'), ('house-d', 'x_75864_House4Upload_blend/House4Upload.blend')]:
    before = set(bpy.data.images)
    objs = append(os.path.join(D, f), images=True)
    objs = [o for o in objs if 'Handle' not in o.name and not o.hide_render]
    imgs = {}
    for i in bpy.data.images:
        if i.packed_file: imgs.setdefault(norm(i.name), i)
    for o in objs:
        for s in o.material_slots:
            m = s.material
            if not m or m.get('fixed'): continue
            kk = norm(m.name); kk = ALIAS.get(kk, kk); simple_mat(m, imgs.get(kk)); m['fixed'] = 1
            if kk.startswith('window'): m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.25
    group(k, objs, dec=0.45)
# ---- Soviet 9-storey panel block (ggbotnet), 0.1 units ----
objs = append(os.path.join(D, 'x_Soviet_Panel_Apartment_House_3D/spah9lvl.blend'))
img = bpy.data.images.load(os.path.join(D, 'x_Soviet_Panel_Apartment_House_3D/spah9lvl.png'))
for o in objs:
    for s in o.material_slots: simple_mat(s.material, img)
group('panel-9', objs, 0.1)
# ---- 16-storey Moscow block (OBJ) ----
n0 = set(bpy.data.objects)
bpy.ops.wm.obj_import(filepath=os.path.join(D, 'x_residential-building-lowpoly-apartment-block/source/my_panel16_14.obj'))
objs = [o for o in bpy.data.objects if o not in n0 and o.type == 'MESH']
for o in objs:
    for s in o.material_slots:
        m = s.material; im = [n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
        simple_mat(m, im[0] if im else None)
group('flats-16', objs)
# ---- brick / stone warehouse (3 skins) ----
for i, skin in enumerate(['Set_01_DiffuseMap.png', 'Set_02_DiffuseMap.png', 'Set_03_DiffuseMap.png']):
    n0 = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(D, 'x_warehouse02/warehouse02.glb'))
    objs = [o for o in bpy.data.objects if o not in n0 and o.type == 'MESH']
    img = bpy.data.images.load(os.path.join(D, 'x_warehouse02', skin))
    for o in objs:
        for s in o.material_slots: s.material = s.material.copy(); simple_mat(s.material, img)
    group('warehouse-' + 'abc'[i], objs)
# ---- industrial pack (rubberduck, PBR edit): diffuse maps only ----
IND = os.path.join(D, 'x_oga_industrial_a52_version_baked_models_0/OGA_industrial_a52_version_baked_models/industrial_final_cycles_baked.blend')
for k, names in [('ind-tank', ['big_tank']), ('ind-garage', ['garage', 'garage_door']), ('ind-garage2', ['garage_2', 'garage_2_door']), ('smokestack', ['smokestack']), ('water-tower', ['tower_2']), ('ind-capsule', ['tank_capsule']), ('container', ['container'])]:
    objs = append(IND, names)
    for o in objs:
        for s in o.material_slots:
            m = s.material
            if m.get('fixed'): continue
            im = [n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and 'diff' in n.image.name]
            if im and not im[0].has_data:
                p = bpy.path.abspath(im[0].filepath); 
                if not os.path.exists(p): p = os.path.join(os.path.dirname(IND), 'baked_textures', os.path.basename(im[0].filepath.replace('\\', '/')))
                im[0].filepath = p; im[0].reload()
            simple_mat(m, im[0] if im else None); m['fixed'] = 1
    group(k, objs)
# ======== batch 2: more types (village + town) ========
import glob
D2 = sys.argv[sys.argv.index('--')+3] if len(sys.argv) > sys.argv.index('--')+3 else D
def imp_obj(path):
    n0 = set(bpy.data.objects); bpy.ops.wm.obj_import(filepath=path)
    return [o for o in bpy.data.objects if o not in n0 and o.type == 'MESH']
def tex_all(objs, img, rough=0.92):
    for o in objs:
        if not o.material_slots: o.data.materials.append(bpy.data.materials.new('m'))
        for s in o.material_slots:
            s.material = (s.material or bpy.data.materials.new('m')).copy(); simple_mat(s.material, img)
def own_tex(objs):
    for o in objs:
        for s in o.material_slots:
            m = s.material
            if not m or m.get('fixed'): continue
            im = [n.image for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image] if m.use_nodes and m.node_tree else []
            im = sorted(im, key=lambda i: bool(re.search(r'normal|_n\.|ao|bump|height|spec|rough', i.name.lower())))
            if not im:
                im = [t.texture.image for t in getattr(m, 'texture_slots', []) or [] if t and getattr(t.texture, 'image', None)]
            simple_mat(m, im[0] if im else None); m['fixed'] = 1
# family houses (drummyfish): baked single-texture versions, three facade variants
for n in range(1, 7):
    objs = imp_obj(os.path.join(D2, f'houses_oga_0/house{n}_baked.obj'))
    img = bpy.data.images.load(os.path.join(D2, 'houses_oga_0/house_%s_bake.png' % 'abc'[(n - 1) % 3]))
    tex_all(objs, img); group(f'fam-{n}', objs, 4.5)
# European town house (ordinary-house)
objs = append(os.path.join(D2, 'house_0/house.blend'), ['house'], images=True); own_tex(objs); group('town-house', objs, 3.3)
# brick/stone two-storey house (Bancroft)
# wooden shed (wood-basic-building)
objs = append(os.path.join(D2, 'house.blend'), ['Plane'], images=True); tex_all(objs, bpy.data.images['house.jpg']); group('shed', objs, 0.5)
# old windmill
# stucco old house
objs = append(os.path.join(D2, 'old_house.blend'), None, images=True); own_tex(objs); group('stucco-house', objs, 1.5)
# Soviet metal garage row (FBX + tga)
n0 = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=os.path.join(D2, 'SMGarage/SMGarage.FBX'))
objs = [o for o in bpy.data.objects if o not in n0 and o.type == 'MESH']; tex_all(objs, bpy.data.images.load(os.path.join(D2, 'SMGarage/SMGarage.tga'))); group('garage-row', objs, 0.75)
# Moscow brick hospital / clinic (OBJ)
objs = imp_obj(os.path.join(D2, 'hosp/src/medzlujba.obj')); own_tex(objs)
import bmesh
for o in objs: # drop the yard fence (its own materials), keep the building
    fence = {i for i, sl in enumerate(o.material_slots) if sl.material and 'zabor' in sl.material.name.lower()}
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in fence or f.calc_center_median().z < 9.5], context='FACES'); bm.to_mesh(o.data); bm.free() # (and the low garage wing behind it)
print('clinic mats', [sl.material.name for o in objs for sl in o.material_slots])
group('clinic', objs)
# textures: at most 512 px (the tall facades 1024 so the windows stay sharp)
big = {'spah9lvl.png'}
for i in bpy.data.images:
    if not i.has_data: continue
    lim = 1024 if i.name in big else 512
    if max(i.size) > lim: s = lim / max(i.size); i.scale(max(1, int(i.size[0]*s)), max(1, int(i.size[1]*s)))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_image_format='JPEG', export_jpeg_quality=80, export_animations=False, export_cameras=False, export_lights=False, export_extras=False)
