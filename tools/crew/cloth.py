import time
# ---------------------------------------------------------------- the cloth: laid round the body with some to spare and let fall (Blender's cloth simulation), so that it folds as cloth does
def mesh_ob(name, m, scale=0.1, tri=False):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(q) for q in m.v * scale], [], [tuple(f) for f in m.f]); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    for q in me.polygons: q.use_smooth = True
    return o
def drape(m, pin, grow=0.07, frames=34, stiff=12, bend=0.35, cols=(), mass=0.25, grav=1.0, pull=None):
    t0 = time.time(); o = mesh_ob('cloth', m); g = o.vertex_groups.new(name='pin')
    for i in np.nonzero(pin > 0.01)[0]: g.add([int(i)], float(min(1, pin[i])), 'REPLACE')
    md = o.modifiers.new('c', 'CLOTH'); s = md.settings; s.quality = 7; s.mass = mass; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff * 0.4; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = 8; s.shear_damping = 5; s.air_damping = 3; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.shrink_min = -grow; s.shrink_max = -grow; s.effector_weights.gravity = grav
    c = md.collision_settings; c.use_collision = True; c.distance_min = 0.004; c.collision_quality = 3; c.use_self_collision = True; c.self_distance_min = 0.003; c.self_friction = 5
    md.point_cache.frame_start = 1; md.point_cache.frame_end = frames; sc_ = bpy.context.scene; sc_.frame_start = 1; sc_.frame_end = frames
    for f in range(1, frames + 1): sc_.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); P = np.empty(len(m.v) * 3); e.data.vertices.foreach_get('co', P); P = P.reshape(-1, 3) * 10; print('drape', len(m.v), 'moved', np.abs(P - m.v).max().round(2), 'sec', round(time.time() - t0, 1), flush=True); bpy.data.objects.remove(o); m.v = P; return m
def collider(m, th=0.006):
    o = mesh_ob('body', m); md = o.modifiers.new('k', 'COLLISION'); o.collision.thickness_outer = th; o.collision.thickness_inner = 0.02; o.collision.cloth_friction = 8; return o
