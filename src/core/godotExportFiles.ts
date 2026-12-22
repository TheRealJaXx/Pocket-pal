// Ready-to-use Godot 4 GDScript files generated to match the exact specification:
// - Save sprite sheet at res://assets/dog_sheet.png
// - AnimatedSprite2D + SpriteFrames built in script + Tweens
// - Zero redrawing/regeneration, zero cross-fade ghosting

export const GODOT_DOG_ANIMATOR_GD = `extends Node2D
class_name DogAnimator

## Drop the attached 1024x1024 (6x5) sprite sheet at res://assets/dog_sheet.png.
@export var sheet_path: String = "res://assets/dog_sheet.png"
@export var walk_speed_px_per_sec: float = 96.0
@export var walk_bounds: Vector2 = Vector2(-180.0, 180.0)
@export var speed_scale: float = 1.0:
	set(v):
		speed_scale = clampf(v, 0.25, 2.5)
		if sprite:
			sprite.speed_scale = speed_scale

const COLS: int = 6
const ROWS: int = 5
const ALIGNED_W: int = 204
const ALIGNED_H: int = 224
const ANCHOR_X: int = 102
const GROUND_Y: int = 210

var sprite: AnimatedSprite2D
var shadow: Polygon2D
var current_anim: StringName = &"idle"

var _facing: int = 1
var _walk_bob_time: float = 0.0
var _idle_hold_timer: float = 0.0
var _idle_mode: String = "hold" # "hold" | "blink" | "pant"
var _idle_seq: Array[int] = []
var _idle_seq_idx: int = 0
var _idle_seq_timer: float = 0.0

var _motion_tween: Tween
var _breath_tween: Tween
var _shadow_base_scale: Vector2 = Vector2.ONE
var _base_y: float = 0.0

func _ready() -> void:
	_base_y = position.y

	# Ground contact shadow (shrinks automatically during play jump arc)
	shadow = Polygon2D.new()
	var pts := PackedVector2Array()
	for i in 24:
		var a := TAU * float(i) / 24.0
		pts.append(Vector2(cos(a) * 52.0, sin(a) * 11.0))
	shadow.polygon = pts
	shadow.color = Color(0.16, 0.13, 0.10, 0.24)
	shadow.position = Vector2(0, 2)
	add_child(shadow)

	# AnimatedSprite2D pivoted at the feet/ground line (no cross-fading = zero ghosting)
	sprite = AnimatedSprite2D.new()
	sprite.centered = false
	sprite.offset = Vector2(-ANCHOR_X, -GROUND_Y)
	sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST_WITH_MIPMAPS
	sprite.sprite_frames = _build_sprite_frames(sheet_path)
	sprite.speed_scale = speed_scale
	sprite.animation_finished.connect(_on_animation_finished)
	add_child(sprite)

	play_anim(&"idle")

func _build_sprite_frames(path: String) -> SpriteFrames:
	var tex: Texture2D = load(path)
	var src_img: Image = tex.get_image()
	if src_img.is_compressed():
		src_img.decompress()
	src_img.convert(Image.FORMAT_RGBA8)

	# 1. Remove opaque white background ONLY by flood-filling from outer edges
	_remove_outer_white_bg(src_img)

	var sw: int = src_img.get_width()
	var sh: int = src_img.get_height()

	# 2. Slice exact rounded edges: round(col * W / 6) and round(row * H / 5)
	var raw_cells: Array = []
	var metrics: Array = []
	for r in ROWS:
		var y0: int = roundi(float(r * sh) / float(ROWS))
		var y1: int = roundi(float((r + 1) * sh) / float(ROWS))
		var row_cells: Array = []
		var row_m: Array = []
		for c in COLS:
			var x0: int = roundi(float(c * sw) / float(COLS))
			var x1: int = roundi(float((c + 1) * sw) / float(COLS))
			var cell: Image = src_img.get_region(Rect2i(x0, y0, x1 - x0, y1 - y0))
			row_cells.append(cell)
			row_m.append(_measure_body(cell))
		raw_cells.append(row_cells)
		metrics.append(row_m)

	# Ground baseline for Row 2 (index 1, play) preserves the natural jump height
	var row2_ground: int = maxi(
		metrics[1][0]["ground_y"],
		maxi(metrics[1][1]["ground_y"], metrics[1][5]["ground_y"])
	)

	# 3. Align every frame on the shared anchor (paw center X, ground line Y)
	var aligned_tex: Array = []
	for r in ROWS:
		var row_t: Array[Texture2D] = []
		for c in COLS:
			var m: Dictionary = metrics[r][c]
			var cell: Image = raw_cells[r][c]
			var canvas := Image.create(ALIGNED_W, ALIGNED_H, false, Image.FORMAT_RGBA8)
			canvas.fill(Color(0, 0, 0, 0))

			var target_bottom: int = row2_ground if r == 1 else int(m["ground_y"])
			var dx: int = roundi(float(ANCHOR_X) - float(m["paw_cx"]))
			var dy: int = roundi(float(GROUND_Y) - float(target_bottom))
			canvas.blit_rect(cell, Rect2i(0, 0, cell.get_width(), cell.get_height()), Vector2i(dx, dy))
			row_t.append(ImageTexture.create_from_image(canvas))
		aligned_tex.append(row_t)

	# 4. Build SpriteFrames with per-frame durations (hold key poses longer)
	var sf := SpriteFrames.new()
	if sf.has_animation(&"default"):
		sf.remove_animation(&"default")

	_add_clip(sf, &"walk", 10.0, true, [
		[aligned_tex[0][0], 1.25], [aligned_tex[0][1], 0.85], [aligned_tex[0][2], 1.15],
		[aligned_tex[0][3], 1.25], [aligned_tex[0][4], 0.85], [aligned_tex[0][5], 1.15],
	])
	_add_clip(sf, &"play", 10.0, false, [
		[aligned_tex[1][0], 1.10], [aligned_tex[1][1], 0.85], [aligned_tex[1][2], 1.00],
		[aligned_tex[1][3], 1.55], [aligned_tex[1][4], 0.90], [aligned_tex[1][5], 1.30],
	])
	_add_clip(sf, &"sit_lick", 4.5, false, [
		[aligned_tex[2][0], 1.25], [aligned_tex[2][1], 1.65], [aligned_tex[2][2], 1.20],
	])
	_add_clip(sf, &"hungry", 4.0, true, [
		[aligned_tex[2][3], 1.30], [aligned_tex[2][4], 0.90],
		[aligned_tex[2][5], 1.45], [aligned_tex[2][4], 0.90],
	])
	_add_clip(sf, &"lie_down", 4.0, false, [
		[aligned_tex[3][0], 1.25], [aligned_tex[3][1], 0.95],
		[aligned_tex[3][2], 1.05], [aligned_tex[3][3], 1.60],
	])
	_add_clip(sf, &"sleep", 1.5, true, [
		[aligned_tex[3][4], 1.10], [aligned_tex[3][5], 0.95],
	])
	# idle uses row 5 manually so frame 1 holds with occasional blink/pant
	_add_clip(sf, &"idle", 6.0, false, [
		[aligned_tex[4][0], 1.0], [aligned_tex[4][1], 0.7], [aligned_tex[4][2], 1.1],
		[aligned_tex[4][3], 1.0], [aligned_tex[4][4], 0.9], [aligned_tex[4][5], 1.0],
	])
	return sf

func _add_clip(sf: SpriteFrames, anim_name: StringName, fps: float, is_loop: bool, items: Array) -> void:
	sf.add_animation(anim_name)
	sf.set_animation_speed(anim_name, fps)
	sf.set_animation_loop(anim_name, is_loop)
	for entry in items:
		sf.add_frame(anim_name, entry[0], float(entry[1]))

func _remove_outer_white_bg(img: Image) -> void:
	var w: int = img.get_width()
	var h: int = img.get_height()
	var white_edges: int = 0
	var checked: int = 0
	for x in range(0, w, 8):
		for y in [0, h - 1]:
			var c := img.get_pixel(x, y)
			checked += 1
			if c.a > 0.85 and c.r >= 0.95 and c.g >= 0.95 and c.b >= 0.95:
				white_edges += 1
	if float(white_edges) / maxf(1.0, float(checked)) < 0.5:
		return # Already transparent!

	var visited := PackedByteArray()
	visited.resize(w * h)
	var stack: Array[Vector2i] = []
	for x in w:
		stack.append(Vector2i(x, 0))
		stack.append(Vector2i(x, h - 1))
	for y in h:
		stack.append(Vector2i(0, y))
		stack.append(Vector2i(w - 1, y))

	while not stack.is_empty():
		var p: Vector2i = stack.pop_back()
		if p.x < 0 or p.x >= w or p.y < 0 or p.y >= h:
			continue
		var idx: int = p.y * w + p.x
		if visited[idx] == 1:
			continue
		var col := img.get_pixel(p.x, p.y)
		if col.a > 0.08 and col.r >= 0.92 and col.g >= 0.92 and col.b >= 0.92:
			visited[idx] = 1
			img.set_pixel(p.x, p.y, Color(col.r, col.g, col.b, 0.0))
			stack.append(Vector2i(p.x + 1, p.y))
			stack.append(Vector2i(p.x - 1, p.y))
			stack.append(Vector2i(p.x, p.y + 1))
			stack.append(Vector2i(p.x, p.y - 1))

func _measure_body(cell: Image) -> Dictionary:
	var cw: int = cell.get_width()
	var ch: int = cell.get_height()
	var visited := PackedByteArray()
	visited.resize(cw * ch)
	var best: Array[Vector2i] = []

	# Largest connected component ignores floating speech bubbles & dizzy swirls
	for y in ch:
		for x in cw:
			var idx: int = y * cw + x
			if visited[idx] == 1 or cell.get_pixel(x, y).a < 0.12:
				continue
			var q: Array[Vector2i] = [Vector2i(x, y)]
			var comp: Array[Vector2i] = []
			visited[idx] = 1
			var head: int = 0
			while head < q.size():
				var cur := q[head]
				head += 1
				comp.append(cur)
				for dir in [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]:
					var nx: int = cur.x + dir.x
					var ny: int = cur.y + dir.y
					if nx >= 0 and nx < cw and ny >= 0 and ny < ch:
						var ni: int = ny * cw + nx
						if visited[ni] == 0 and cell.get_pixel(nx, ny).a >= 0.12:
							visited[ni] = 1
							q.append(Vector2i(nx, ny))
			if comp.size() > best.size():
				best = comp

	if best.is_empty():
		return {"paw_cx": cw * 0.5, "ground_y": ch - 1}

	var top_y: int = ch
	var bot_y: int = 0
	for p in best:
		top_y = mini(top_y, p.y)
		bot_y = maxi(bot_y, p.y)

	var body_h: int = bot_y - top_y + 1
	var paw_band_top: int = bot_y - maxi(6, roundi(body_h * 0.22))
	var paw_min_x: int = cw
	var paw_max_x: int = 0
	for p in best:
		if p.y >= paw_band_top:
			paw_min_x = mini(paw_min_x, p.x)
			paw_max_x = maxi(paw_max_x, p.x)

	return {"paw_cx": (paw_min_x + paw_max_x) * 0.5, "ground_y": bot_y}

func play_anim(anim_name: StringName) -> void:
	current_anim = anim_name
	_stop_tweens()
	sprite.position = Vector2.ZERO
	sprite.scale = Vector2.ONE
	shadow.scale = _shadow_base_scale
	_walk_bob_time = 0.0

	if anim_name == &"idle":
		sprite.stop()
		sprite.animation = &"idle"
		sprite.frame = 0
		_idle_mode = "hold"
		_idle_hold_timer = randf_range(1.6, 3.2)
		_start_breathing(0.025, 2.3)
	elif anim_name == &"sit_lick":
		sprite.play(&"sit_lick")
		_start_breathing(0.022, 2.4)
	elif anim_name == &"hungry":
		sprite.play(&"hungry")
		_start_breathing(0.02, 1.9)
	elif anim_name == &"sleep":
		sprite.play(&"sleep")
		_start_breathing(0.036, 3.4)
	elif anim_name == &"lie_down":
		sprite.play(&"lie_down")
	elif anim_name == &"walk":
		sprite.play(&"walk")
	elif anim_name == &"play":
		sprite.play(&"play")
		_run_play_jump_tween()

func _run_play_jump_tween() -> void:
	var dur_scale: float = 1.0 / maxf(0.25, speed_scale)
	_motion_tween = create_tween()
	# Take-off squash
	_motion_tween.tween_property(sprite, "scale", Vector2(1.10, 0.88), 0.11 * dur_scale).set_trans(Tween.TRANS_QUAD)
	# Eased jump arc up + stretch + shadow shrinks
	_motion_tween.parallel().tween_property(sprite, "position:y", -58.0, 0.24 * dur_scale).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT).set_delay(0.11 * dur_scale)
	_motion_tween.parallel().tween_property(sprite, "scale", Vector2(0.93, 1.08), 0.18 * dur_scale).set_delay(0.11 * dur_scale)
	_motion_tween.parallel().tween_property(shadow, "scale", Vector2(0.55, 0.55), 0.24 * dur_scale).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT).set_delay(0.11 * dur_scale)
	# Eased descent + shadow grows back
	_motion_tween.tween_property(sprite, "position:y", 0.0, 0.23 * dur_scale).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	_motion_tween.parallel().tween_property(shadow, "scale", _shadow_base_scale, 0.23 * dur_scale).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_IN)
	# Landing squash & settle
	_motion_tween.tween_property(sprite, "scale", Vector2(1.12, 0.86), 0.08 * dur_scale)
	_motion_tween.tween_property(sprite, "scale", Vector2.ONE, 0.12 * dur_scale).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)

func _start_breathing(amount: float, period: float) -> void:
	_breath_tween = create_tween().set_loops()
	_breath_tween.tween_property(sprite, "scale", Vector2(1.0 + amount * 0.55, 1.0 - amount), period * 0.5).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
	_breath_tween.tween_property(sprite, "scale", Vector2(1.0 - amount * 0.35, 1.0 + amount * 0.85), period * 0.5).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)

func _stop_tweens() -> void:
	if _motion_tween and _motion_tween.is_valid():
		_motion_tween.kill()
	if _breath_tween and _breath_tween.is_valid():
		_breath_tween.kill()

func _process(delta: float) -> void:
	var dt: float = delta * speed_scale
	if current_anim == &"walk":
		position.x += _facing * walk_speed_px_per_sec * dt
		if position.x >= walk_bounds.y:
			position.x = walk_bounds.y
			_facing = -1
		elif position.x <= walk_bounds.x:
			position.x = walk_bounds.x
			_facing = 1
		sprite.flip_h = _facing < 0
		_walk_bob_time += dt * 10.0 * PI / 3.0
		sprite.position.y = -absf(sin(_walk_bob_time)) * 4.5
		var s := 1.0 - absf(sin(_walk_bob_time)) * 0.07
		shadow.scale = Vector2(s, s)
	elif current_anim == &"idle":
		_step_idle(dt)

func _step_idle(dt: float) -> void:
	if _idle_mode == "hold":
		_idle_hold_timer -= dt
		if _idle_hold_timer <= 0.0:
			if randf() < 0.65:
				_idle_mode = "blink"
				_idle_seq = [1, 2, 1, 0]
			else:
				_idle_mode = "pant"
				_idle_seq = [3, 4, 5, 0]
			_idle_seq_idx = 0
			_idle_seq_timer = 0.14
			sprite.frame = _idle_seq[0]
	else:
		_idle_seq_timer -= dt
		if _idle_seq_timer <= 0.0:
			_idle_seq_idx += 1
			if _idle_seq_idx >= _idle_seq.size():
				_idle_mode = "hold"
				sprite.frame = 0
				_idle_hold_timer = randf_range(1.6, 3.4)
			else:
				sprite.frame = _idle_seq[_idle_seq_idx]
				_idle_seq_timer = 0.16 if _idle_mode == "blink" else 0.20

func _on_animation_finished() -> void:
	if current_anim == &"play":
		play_anim(&"idle")
	elif current_anim == &"lie_down":
		play_anim(&"sleep")
`;

export const GODOT_TEST_SCENE_GD = `extends Control

## Test scene with one button per animation and a speed slider.
const ANIMS: Array[StringName] = [
	&"walk", &"play", &"sit_lick", &"hungry", &"lie_down", &"sleep", &"idle"
]

var dog: DogAnimator
var status_label: Label

func _ready() -> void:
	# Cozy background
	var bg := ColorRect.new()
	bg.color = Color("#eef2e4")
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(bg)

	# Ground strip
	var ground := ColorRect.new()
	ground.color = Color("#98ba78")
	ground.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	ground.offset_top = -240
	add_child(ground)

	# Dog stage node
	dog = DogAnimator.new()
	dog.position = Vector2(get_viewport_rect().size.x * 0.5, get_viewport_rect().size.y - 220)
	add_child(dog)

	# Controls panel at bottom
	var panel := VBoxContainer.new()
	panel.set_anchors_preset(Control.PRESET_BOTTOM_WIDE)
	panel.offset_left = 24
	panel.offset_right = -24
	panel.offset_top = -180
	panel.offset_bottom = -20
	add_child(panel)

	status_label = Label.new()
	status_label.text = "Animation: idle · Speed: 1.00x"
	status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	status_label.modulate = Color("#2c2520")
	panel.add_child(status_label)

	var btn_row := HFlowContainer.new()
	btn_row.alignment = FlowContainer.ALIGNMENT_CENTER
	panel.add_child(btn_row)

	for anim_name in ANIMS:
		var btn := Button.new()
		btn.text = String(anim_name)
		btn.custom_minimum_size = Vector2(96, 40)
		btn.pressed.connect(func() -> void:
			dog.play_anim(anim_name)
			_update_status()
		)
		btn_row.add_child(btn)

	var slider_row := HBoxContainer.new()
	slider_row.alignment = BoxContainer.ALIGNMENT_CENTER
	panel.add_child(slider_row)

	var lbl := Label.new()
	lbl.text = "Speed"
	lbl.modulate = Color("#2c2520")
	slider_row.add_child(lbl)

	var slider := HSlider.new()
	slider.min_value = 0.25
	slider.max_value = 2.5
	slider.step = 0.05
	slider.value = 1.0
	slider.custom_minimum_size = Vector2(260, 28)
	slider.value_changed.connect(func(v: float) -> void:
		dog.speed_scale = v
		_update_status()
	)
	slider_row.add_child(slider)

func _update_status() -> void:
	status_label.text = "Animation: %s · Speed: %.2fx" % [dog.current_anim, dog.speed_scale]
`;

export const GODOT_TEST_SCENE_TSCN = `[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://dog_test_scene.gd" id="1"]

[node name="DogTestScene" type="Control"]
layout_mode = 3
anchors_preset = 15
anchor_right = 1.0
anchor_bottom = 1.0
grow_horizontal = 2
grow_vertical = 2
script = ExtResource("1")
`;
