exec(open('fig.py').read()); exec(open('cloth.py').read()); exec(open('shot.py').read()); bpy.ops.wm.read_factory_settings(use_empty=True)
mt = bpy.data.materials.new('v'); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = 0.8; a = mt.node_tree.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; mt.node_tree.links.new(a.outputs[0], b.inputs['Base Color'])
for i, gs in enumerate((('base', 'chest', 'sc', 'board', 'inf', 'steel'), ('base', 'chest', 'board', 'cap', 'holster'), ('base', 'chest', 'padded', 'holster'), ('base', 'vest', 'modern'))):
    m = join([q for g in gs for q in GR[g]]); m.v = m.v + [(i - 1.5) * 8.4, 0, 0] if 0 else m.v @ np.array([[.98, 0, 0], [0, 1, 0], [0, 0, 1]]) + [(i - 1.5) * 9.4, 0, 0]; o = mesh_ob('m%d' % i, m); at = o.data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.hstack([m.c, np.ones((len(m.c), 1))]).ravel()); o.data.materials.append(mt)
print('built', flush=True); A = sys.argv[-1]
if A == 'full': shot('b.png', [(0, 0.1)], (1500, 760), (0, -0.05, 0), 9, 85, 16)
else:
    for i in ([1] if A == 'cap' else range(4)): shot(f'h{i}.png', [(25, 0.05), (90, 0.0), (0, 0.0)] if A == 'cap' else [(25, 0.05), (150, 0.1)], (520, 520), ((i - 1.5) * 0.94, 0.66, 0.02), 2.2, 120, 16)
