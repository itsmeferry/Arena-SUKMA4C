import bpy, math, os, json
from mathutils import Vector
from math import sin, cos, pi

OUT = os.environ.get("PET_ASSET_OUT", "assets/pet-visual-registry/pet_dragon_fire")
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

STAGES = [
    (1,"starter",.88,.90,.88,.90,False,False),(3,"youngling",.98,.98,1.12,1.15,False,False),
    (5,"awakened",1.14,1.06,1.48,1.40,True,False),(8,"ascendant",1.28,1.12,1.95,1.72,True,False),
    (11,"mythic",1.45,1.18,2.42,2.05,True,True),(15,"ultimate",1.66,1.26,2.95,2.45,True,True),
]
def mat(name,color,metallic=0.0,rough=.42,emission=None,strength=0.0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF"); p.inputs["Base Color"].default_value=(*color,1)
    p.inputs["Metallic"].default_value=metallic; p.inputs["Roughness"].default_value=rough
    if emission:
        p.inputs["Emission Color"].default_value=(*emission,1); p.inputs["Emission Strength"].default_value=strength
    return m
MAT={
 "scale":mat("PBR_Scale_Fire_Orange",(.92,.105,.025),.16,.31),"light":mat("PBR_Scale_Sunlit",(1,.27,.035),.12,.34),
 "belly":mat("PBR_Belly_Warm_Cream",(1,.72,.43),0,.58),"muzzle":mat("PBR_Muzzle_Cream",(1,.83,.61),0,.52),
 "horn":mat("PBR_Horn_Ivory_Gold",(1,.69,.23),.28,.3),"gold":mat("PBR_Armor_Champagne_Gold",(.96,.53,.075),.78,.24),
 "gold2":mat("PBR_Armor_Highlight",(1,.79,.28),.68,.22),"wing":mat("PBR_Wing_Membrane",(.72,.075,.035),.12,.42),
 "wing2":mat("PBR_Wing_Inner",(1,.24,.045),.08,.4),"white":mat("PBR_Eye_White",(1,.98,.9),0,.2),
 "iris":mat("PBR_Eye_Teal",(.015,.72,.68),.15,.16),"pupil":mat("PBR_Eye_Obsidian",(.006,.018,.028),.05,.12),
 "shine":mat("PBR_Eye_Glint",(1,1,1),0,.08,(1,1,1),.35),"claw":mat("PBR_Claw_Warm_Ivory",(1,.79,.52),.08,.32),
 "ember":mat("PBR_Ember_Emission",(1,.16,.015),.1,.25,(1,.075,.005),2.8),
 "cyan":mat("PBR_Gem_Teal",(.02,.82,.91),.45,.18,(.01,.35,.48),.65),
 "purple":mat("PBR_Aura_Violet",(.38,.12,.95),.28,.22,(.28,.04,1),1.4)
}
def assign(o,m):
    o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=True
    return o
def uv(name,loc,scale,material,bone,seg=32,rings=20,rotation=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,location=loc)
    o=bpy.context.object;o.name=name;o.scale=scale
    if rotation:o.rotation_euler=rotation
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    assign(o,material);o["rig_bone"]=bone;return o
def cone(name,loc,radius,depth,material,bone,direction=(0,0,1),vertices=24):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices,radius1=radius,radius2=.018,depth=depth,location=loc)
    o=bpy.context.object;o.name=name;o.rotation_mode='QUATERNION'
    o.rotation_quaternion=Vector((0,0,1)).rotation_difference(Vector(direction).normalized())
    assign(o,material);o["rig_bone"]=bone;return o
def curve_mesh(name,points,bevel,material,bone):
    c=bpy.data.curves.new(name+"_Curve","CURVE");c.dimensions='3D';c.resolution_u=12
    s=c.splines.new('BEZIER');s.bezier_points.add(len(points)-1)
    for p,co in zip(s.bezier_points,points):p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
    c.bevel_depth=bevel;c.bevel_resolution=3;o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH')
    o=bpy.context.object;assign(o,material);o["rig_bone"]=bone;return o
def wing(side,span,stage,bone):
    base=(side*.40,1.42,-.20)
    verts=[base,(side*(.66+span*.24),1.72,-.22),(side*(.80+span*.35),2.15,-.22),
      (side*(1.02+span*.42),1.78,-.22),(side*(1.20+span*.45),1.18,-.22),
      (side*(.92+span*.30),1.30,-.22),(side*(.72+span*.18),1.06,-.22)]
    me=bpy.data.meshes.new("WingMembraneMesh");me.from_pydata(verts,[],[(0,1,2,3,4,5,6)]);me.update()
    ob=bpy.data.objects.new("Wing_L" if side<0 else "Wing_R",me);bpy.context.collection.objects.link(ob)
    assign(ob,MAT["wing"] if stage<8 else MAT["wing2"]);ob["rig_bone"]=bone
    for i,idx in enumerate([2,3,4,5,6]):
        p=verts[idx];curve_mesh("Wing_Rib_%s_%02d"%(bone,i),[base,(base[0]*.55+p[0]*.45,base[1]*.55+p[1]*.45,-.18),p],
        .018 if stage<8 else .025,MAT["gold"] if stage>=11 else MAT["light"],bone)
    return ob
def build_rig():
    ad=bpy.data.armatures.new("NagaApi_Rig");rig=bpy.data.objects.new("NagaApi_Rig",ad);bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig;rig.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
    specs=[
      ("root",(0,0,0),(0,.3,0),None),("pelvis",(0,.95,-.2),(0,1.15,-.2),"root"),
      ("spine_01",(0,1.0,-.12),(0,1.35,-.08),"pelvis"),("spine_02",(0,1.35,-.08),(0,1.62,.05),"spine_01"),
      ("neck",(0,1.58,.05),(0,1.86,.24),"spine_02"),("head",(0,1.85,.24),(0,2.18,.46),"neck"),
      ("jaw",(0,1.88,.48),(0,1.75,.65),"head"),("wing_root.L",(-.34,1.42,-.2),(-.9,1.42,-.2),"spine_02"),
      ("wing_root.R",(.34,1.42,-.2),(.9,1.42,-.2),"spine_02"),
      ("front_leg.L",(-.3,.75,.35),(-.3,.25,.42),"spine_01"),("front_leg.R",(.3,.75,.35),(.3,.25,.42),"spine_01"),
      ("hind_leg.L",(-.32,.72,-.48),(-.32,.23,-.52),"pelvis"),("hind_leg.R",(.32,.72,-.48),(.32,.23,-.52),"pelvis"),
      ("tail_01",(0,1,-.48),(0,.92,-.9),"pelvis"),("tail_02",(0,.92,-.9),(0,.85,-1.28),"tail_01"),
      ("tail_03",(0,.85,-1.28),(0,.8,-1.62),"tail_02"),("tail_tip",(0,.8,-1.62),(0,.78,-1.88),"tail_03")]
    for n,h,t,parent in specs:
        b=ad.edit_bones.new(n);b.head=h;b.tail=t
        if parent:b.parent=ad.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT');rig.show_in_front=True;return rig
def skin(o,rig):
    bone=o.get("rig_bone","spine_01");vg=o.vertex_groups.new(name=bone)
    vg.add(list(range(len(o.data.vertices))),1.0,'REPLACE');mod=o.modifiers.new("NagaApi_Skin","ARMATURE");mod.object=rig;o.parent=rig
def action(rig,name,keys):
    a=bpy.data.actions.new(name);rig.animation_data_create();rig.animation_data.action=a
    for bn,ch,vals in keys:
        pb=rig.pose.bones.get(bn)
        if not pb:continue
        pb.rotation_mode='XYZ'
        for frame,value in vals:setattr(pb,ch,value);pb.keyframe_insert(data_path=ch,frame=frame,group=bn)
    if hasattr(a,"fcurves"):
        for fc in a.fcurves:
            for kp in fc.keyframe_points:kp.interpolation="BEZIER"
    return a
def build_stage(stage,name,bs,hs,ws,height,armor,aura):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    rig=build_rig()
    def add(o):skin(o,rig);return o
    add(uv("Body_Core",(0,1.10,-.08),(.48*bs,.49*bs,.60*bs),MAT["scale"],"spine_01"))
    add(uv("Belly_Plate",(0,1.08,.43),(.34*bs,.39*bs,.16*bs),MAT["belly"],"spine_01"))
    add(uv("Neck",(0,1.57,.22),(.29*bs,.38*bs,.30*bs),MAT["light"],"neck"))
    add(uv("Head",(0,1.95,.42),(.57*hs,.56*hs,.52*hs),MAT["scale"],"head",48,32))
    add(uv("Muzzle",(0,1.76,.82),(.37*hs,.22*hs,.25*hs),MAT["muzzle"],"jaw"))
    curve_mesh("Friendly_Smile",[(-.18*hs,1.70,.99),(0,1.66,1.015),(.18*hs,1.70,.99)],.018,MAT["scale"],"jaw")
    # Skin all newly created character meshes through one shared rig.
    for o in list(bpy.context.scene.objects):
        if o.type=='MESH' and o.get("rig_bone") and not any(m.type=='ARMATURE' for m in o.modifiers):skin(o,rig)
    for side in [-1,1]:
        add(uv("Nostril",(side*.13*hs,1.84,1.025),(.035,.025,.018),MAT["pupil"],"head",16,12))
        eye=add(uv("Eye_White",(side*.245*hs,2.01,.835),(.17*hs,.205*hs,.085),MAT["white"],"head",32,24))
        add(uv("Eye_Iris",(side*.245*hs,2,.908),(.112*hs,.137*hs,.045),MAT["iris"],"head",32,24))
        pupil=add(uv("Eye_Pupil",(side*.245*hs,1.995,.945),(.066*hs,.096*hs,.025),MAT["pupil"],"head",32,24))
        pupil.shape_key_add(name="Basis");blink=pupil.shape_key_add(name="Blink")
        for v in blink.data:v.co.y*=.22
        add(uv("Eye_Glint",(side*.275*hs,2.055,.971),(.035,.045,.018),MAT["shine"],"head",16,12))
        add(uv("Cheek",(side*.36*hs,1.82,.79),(.12,.09,.07),MAT["light"],"head",20,14))
        for z,bn in [(.38,"front_leg.L" if side<0 else "front_leg.R"),(-.50,"hind_leg.L" if side<0 else "hind_leg.R")]:
            x=side*(.31 if "front" in bn else .34)
            add(uv("Leg",(x,.42,z),(.19*bs,.34*bs,.21*bs),MAT["scale"],bn))
            add(uv("Foot",(x,.14,z+.05),(.22*bs,.14,.27*bs),MAT["light"],bn))
            add(uv("Paw_Toe",(x,.13,z+.12),(.09,.105,.13),MAT["claw"],bn,16,12))
    for i,(z,y,r,bn) in enumerate([(-.52,.96,.23,"tail_01"),(-.86,.91,.19,"tail_02"),(-1.18,.86,.14,"tail_03"),(-1.48,.82,.10,"tail_tip")]):
        add(uv("Tail_Segment_%d"%i,(0,y,z),(r,r,r*1.55),MAT["scale"],bn,24,16,rotation=(.2,0,0)))
    add(cone("Tail_Flame",(0,.91,-1.78),.16,.42,MAT["ember"],"tail_tip",direction=(0,.4,-1)))
    horn=.23+max(0,stage-1)*.035
    for side in [-1,1]:add(cone("Soft_Horn",(side*.34,2.30,.32),.105*hs,horn,MAT["horn"],"head",direction=(side*.35,.85,-.15)))
    add(cone("Forehead_Crest",(0,2.43,.40),.12*hs,.30+stage*.018,MAT["gold2"],"head",direction=(0,1,.08)))
    wing(-1,ws,stage,"wing_root.L");wing(1,ws,stage,"wing_root.R")
    for o in list(bpy.context.scene.objects):
        if o.type=='MESH' and o.get("rig_bone") and not any(m.type=='ARMATURE' for m in o.modifiers):skin(o,rig)
    for side in [-1,1]:
        for j in range(3 if stage>=5 else 1):
            add(uv("Back_Scale",(side*(.32+j*.07),1.48+j*.10,-.35-j*.10),(.11,.13,.12),MAT["light"],"spine_02",16,12))
    if armor:
        add(uv("Chest_Armor",(0,1.25,.57),(.38,.28,.13),MAT["gold"],"spine_01"))
        for side in [-1,1]:
            add(uv("Shoulder_Armor",(side*.43,1.48,.05),(.22,.16,.24),MAT["gold2"],"spine_02"))
            add(uv("Shoulder_Gem",(side*.46,1.52,.20),(.085,.09,.055),MAT["cyan"],"spine_02"))
    if stage>=8:
        for side in [-1,1]:
            curve_mesh("Wing_Emissive_Vein",[(side*.55,1.45,-.12),(side*(.9+ws*.2),1.78,-.12),(side*(1.1+ws*.3),1.3,-.12)],.014,MAT["cyan"] if stage>=11 else MAT["gold2"],"wing_root.L" if side<0 else "wing_root.R")
    if stage>=11:
        bpy.ops.mesh.primitive_torus_add(major_radius=.56,minor_radius=.035,major_segments=48,minor_segments=10,location=(0,2.62,-.42),rotation=(pi/2,0,0))
        h=bpy.context.object;h.name="Solar_Halo";assign(h,MAT["gold2"]);h["rig_bone"]="spine_02";skin(h,rig)
        for side in [-1,1]:add(cone("Armor_Spike",(side*.47,1.70,-.10),.09,.30,MAT["gold"],"spine_02",direction=(side*.4,.8,-.1)))
    if stage==15:
        bpy.ops.mesh.primitive_torus_add(major_radius=.78,minor_radius=.042,major_segments=56,minor_segments=12,location=(0,2.82,-.52),rotation=(pi/2,0,0))
        h=bpy.context.object;h.name="Ultimate_Outer_Halo";assign(h,MAT["purple"]);h["rig_bone"]="spine_02";skin(h,rig)
        add(cone("Ultimate_Crown",(0,2.57,.39),.20,.48,MAT["gold2"],"head",direction=(0,1,.1)))
        add(uv("Crown_Gem",(0,2.67,.47),(.095,.11,.055),MAT["cyan"],"head"))
    if aura:
        for side in [-1,1]:add(uv("Aura_Ember",(side*.82,1.20,-.18),(.07,.10,.07),MAT["ember"],"spine_02",16,12))
    action(rig,"Idle_Grounded",[("spine_01","rotation_euler",[(1,(0,0,0)),(24,(.015,0,0)),(48,(0,0,0))]),("head","rotation_euler",[(1,(0,0,0)),(24,(0,.025,0)),(48,(0,0,0))])])
    action(rig,"Wing_Flap_Grounded",[("wing_root.L","rotation_euler",[(1,(0,0,-.10)),(12,(.18,0,-.10)),(24,(-.10,0,-.10)),(36,(.18,0,-.10)),(48,(0,0,-.10))]),("wing_root.R","rotation_euler",[(1,(0,0,.10)),(12,(-.18,0,.10)),(24,(.10,0,.10)),(36,(-.18,0,.10)),(48,(0,0,.10))])])
    action(rig,"Tail_Sway",[("tail_01","rotation_euler",[(1,(0,-.12,0)),(24,(0,.12,0)),(48,(0,-.12,0))])])
    action(rig,"Cheer",[("spine_02","rotation_euler",[(1,(0,0,0)),(10,(-.12,0,0)),(20,(0,0,0))])])
    action(rig,"Evolution_Flourish",[("head","rotation_euler",[(1,(0,0,0)),(12,(-.18,0,0)),(24,(0,0,0))])])
    action(rig,"Walk",[("front_leg.L","rotation_euler",[(1,(.22,0,0)),(12,(-.22,0,0)),(24,(.22,0,0))])])
    action(rig,"Land",[("root","location",[(1,(0,0,0)),(8,(0,.08,0)),(16,(0,0,0))])])
    action(rig,"Breath",[("spine_02","scale",[(1,(1,1,1)),(24,(1.015,1.015,1.015)),(48,(1,1,1))])])
    # The authoring meshes/bones above are authored in a Y-up local convention.
    # Blender and the render stage are Z-up. Rotate the complete rig once, then
    # apply the stage growth factor so each evolution has a real size change.
    rig.rotation_mode='XYZ'
    rig.rotation_euler.x=pi/2
    rig.scale=(height,height,height)
    bpy.context.view_layer.update()
    rig_bounds=[]
    for obj in bpy.context.scene.objects:
        if obj.type=='MESH' and obj.get("rig_bone"):
            rig_bounds.extend([obj.matrix_world @ Vector(corner) for corner in obj.bound_box])
    if not rig_bounds:
        raise RuntimeError("NagaApi stage has no skinned mesh bounds")
    lowest_z=min(v.z for v in rig_bounds)
    rig.location.z-=lowest_z
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for o in bpy.context.scene.objects:
        if o==rig or o.get("rig_bone"):o.select_set(True)
    bpy.context.view_layer.objects.active=rig
    glb=os.path.join(OUT,f"naga-api-level-{stage:02d}-{name}.glb")
    bpy.ops.export_scene.gltf(filepath=glb,export_format='GLB',use_selection=True,export_apply=True,
      export_skins=True,export_animations=True,export_animation_mode='ACTIONS',export_morph=True,
      export_materials='EXPORT',export_image_format='AUTO',export_yup=True,export_cameras=False,export_lights=False)
    return glb
def render_exported(glb,stage,name):
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False);bpy.ops.import_scene.gltf(filepath=glb)
    bpy.context.view_layer.update()
    bounds=[]
    for obj in bpy.context.scene.objects:
        if obj.type=="MESH" and obj.name!="":
            bounds.extend([obj.matrix_world @ Vector(corner) for corner in obj.bound_box])
    minv=Vector((min(v.x for v in bounds),min(v.y for v in bounds),min(v.z for v in bounds)))
    maxv=Vector((max(v.x for v in bounds),max(v.y for v in bounds),max(v.z for v in bounds)))
    target=(minv+maxv)*.5
    span=max(maxv.x-minv.x,maxv.y-minv.y,maxv.z-minv.z,1.0)
    # Imported GLB is now Blender Z-up. The dragon's face points toward -Y.
    camloc=target+Vector((span*.72,-span*2.15,span*.58))
    bpy.ops.object.camera_add(location=camloc);cam=bpy.context.object
    cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=52;bpy.context.scene.camera=cam
    def area(n,loc,power,color,size):
        bpy.ops.object.light_add(type='AREA',location=loc);l=bpy.context.object
        l.name=n;l.data.energy=power;l.data.color=color;l.data.shape='DISK';l.data.size=size
        l.rotation_euler=(target-l.location).to_track_quat('-Z','Y').to_euler()
    area("Key_Softbox",(span*1.8,-span*1.8,span*2.1),1100,(1,.78,.56),span*1.5)
    area("Fill_Softbox",(-span*1.7,-span*1.0,span*.9),800,(.42,.68,1),span*1.4)
    area("Rim_Softbox",(0,span*1.5,span*1.7),1300,(1,.25,.08),span*1.3)
    # Ground pedestal is aligned to Blender's Z-up axis and placed under the feet.
    pedestal_z=minv.z-.11
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=max(span*.56,1.05),depth=.16,location=(target.x,target.y,pedestal_z))
    ped=bpy.context.object;ped.name="Render_Only_Pedestal";ped.data.materials.append(MAT["gold"])
    bevel=ped.modifiers.new("Soft_Edge","BEVEL");bevel.width=.06;bevel.segments=3;ped.modifiers.new("Weighted_Normals","WEIGHTED_NORMAL")
    world=bpy.data.worlds.new("PintarVerse_Studio") if not bpy.data.worlds else bpy.data.worlds[0]
    bpy.context.scene.world=world;world.use_nodes=True;world.node_tree.nodes["Background"].inputs[0].default_value=(.012,.025,.09,1);world.node_tree.nodes["Background"].inputs[1].default_value=.45
    s=bpy.context.scene;s.render.engine='BLENDER_EEVEE';s.render.resolution_x=900;s.render.resolution_y=900;s.render.resolution_percentage=100
    s.view_settings.view_transform='AgX';s.render.image_settings.file_format='PNG';s.render.filepath=os.path.join(OUT,f"level-{stage:02d}-{name}.png")
    bpy.ops.render.render(write_still=True)
def main():
    for stage,name,bs,hs,ws,h,armor,aura in STAGES:
        glb=build_stage(stage,name,bs,hs,ws,h,armor,aura);render_exported(glb,stage,name);print("BUILT_AND_RENDERED",stage,glb)
    manifest={"schemaVersion":2,"petId":"pet_dragon_fire","revision":"naga-api-production-r2","displayName":"Naga Api","upAxis":"+Y","forwardAxis":"+Z","unitScale":1.0,"groundOffset":0.0,
      "animations":{"idle":"Idle_Grounded","flap":"Wing_Flap_Grounded","tail":"Tail_Sway","walk":"Walk","land":"Land","cheer":"Cheer","evolution":"Evolution_Flourish","breath":"Breath"},"stages":{}}
    for stage,name,*_ in STAGES:manifest["stages"][str(stage)]={"model":f"naga-api-level-{stage:02d}-{name}.glb"}
    with open(os.path.join(OUT,"manifest.json"),"w") as f:json.dump(manifest,f,indent=2)
    with open(os.path.join(OUT,"REVISION.md"),"w") as f:
        f.write("# Naga Api — Production GLB Revision R2\n\nCoordinate-space corrected: Y-up GLB, +Z forward, Z-up Blender render scene. Stage growth scale is applied to the complete rig. Each PNG preview is rendered by re-importing the exact exported GLB.\n")
        for stage,name,*_ in STAGES:f.write(f"\n## Level {stage} — {name.title()}\n\n![Level {stage}](level-{stage:02d}-{name}.png)\n")
    print("NAGA_API_REVISION_READY")
if __name__=="__main__":main()
