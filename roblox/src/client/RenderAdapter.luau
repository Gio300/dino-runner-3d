-- Turns a sim snapshot into parts, neon, and a scripted camera.
-- The simulator never sees Instances. Pass the normalized view rectangle
-- from the console (origin top-left) so the dino sits in the screen hole.

local Workspace = game:GetService("Workspace")

local Shared = game:GetService("ReplicatedStorage"):WaitForChild("Shared")
local Sprites = require(Shared:WaitForChild("Sprites"))

local DINO_FRAMES = {
	stand = true,
	run1 = true,
	run2 = true,
	duck1 = true,
	duck2 = true,
}

local SEG_LEN = 96
local SEG_WIDTH = 90
local SEG_COUNT = 8

local RenderAdapter = {}
RenderAdapter.__index = RenderAdapter

local function rgb(channels)
	return Color3.fromRGB(channels[1], channels[2], channels[3])
end

local function basePart(): Part
	local part = Instance.new("Part")
	part.Anchored = true
	part.CanCollide = false
	part.CanQuery = false
	part.CanTouch = false
	part.CastShadow = false
	part.TopSurface = Enum.SurfaceType.Smooth
	part.BottomSurface = Enum.SurfaceType.Smooth
	return part
end

local function capture(model: Model)
	local list = {}
	for _, descendant in model:GetDescendants() do
		if descendant:IsA("BasePart") then
			table.insert(list, {
				part = descendant,
				cf = descendant.CFrame,
			})
		end
	end
	return list
end

local function place(list, pose: CFrame)
	for _, item in list do
		item.part.CFrame = pose * item.cf
	end
end

function RenderAdapter.mount(config)
	local palette = config.palette
	local voxel = config.voxel
	local folder = Instance.new("Folder")
	folder.Name = "DinoRunnerVisuals"
	folder.Parent = Workspace

	local neon = rgb(palette.neon)
	local groundColor = rgb(palette.ground)
	local dinoColor = rgb(palette.dino)
	local eyeColor = rgb(palette.eye)
	local obstacleColor = rgb(palette.obstacle)

	local function buildDino(name: string): Model
		local rows = Sprites.frames[name]
		local model = Instance.new("Model")
		model.Name = name
		local nRows = #rows
		for rowIndex, row in rows do
			for col = 1, #row do
				if string.sub(row, col, col) == "#" then
					local part = basePart()
					part.Name = "Voxel"
					part.Material = Enum.Material.SmoothPlastic
					part.Color = dinoColor
					part.Size = Vector3.new(voxel.stride - voxel.gap, voxel.stride - voxel.gap, voxel.depth)
					part.CFrame = CFrame.new((col - 0.5) * voxel.stride, (nRows - rowIndex + 0.5) * voxel.stride, 0)
					part.Parent = model
				end
			end
		end
		local eye = Sprites.eyes[name]
		if eye then
			local part = basePart()
			part.Name = "Eye"
			part.Material = Enum.Material.SmoothPlastic
			part.Color = eyeColor
			part.Size = Vector3.new(voxel.stride * 0.62, voxel.stride * 0.62, voxel.stride * 0.38)
			part.CFrame = CFrame.new(
				(eye.col - 0.5) * voxel.stride,
				(nRows - eye.row + 0.5) * voxel.stride,
				voxel.depth * 0.5 + voxel.stride * 0.1
			)
			part.Parent = model
		end
		return model
	end

	local function buildObstacle(name: string): Model
		local rows = Sprites.frames[name]
		local model = Instance.new("Model")
		model.Name = name
		local nRows = #rows
		local function bar(c0: number, c1: number, rowIndex: number)
			local count = c1 - c0 + 1
			local width = count * voxel.stride - voxel.gap
			local height = voxel.stride - voxel.gap
			local depth = voxel.depth
			local cf = CFrame.new(((c0 + c1) * 0.5 - 0.5) * voxel.stride, (nRows - rowIndex + 0.5) * voxel.stride, 0)
			local outer = basePart()
			outer.Name = "Glow"
			outer.Material = Enum.Material.Neon
			outer.Color = neon
			outer.Size = Vector3.new(width, height, depth)
			outer.CFrame = cf
			outer.Parent = model
			local inner = basePart()
			inner.Name = "Fill"
			inner.Material = Enum.Material.SmoothPlastic
			inner.Color = obstacleColor
			inner.Size = Vector3.new(math.max(width - 0.16, 0.08), math.max(height - 0.16, 0.08), math.max(depth - 0.22, 0.08))
			inner.CFrame = cf
			inner.Parent = model
		end
		for rowIndex, row in rows do
			local col = 1
			while col <= #row do
				if string.sub(row, col, col) == "#" then
					local startCol = col
					while col <= #row and string.sub(row, col, col) == "#" do
						col += 1
					end
					bar(startCol, col - 1, rowIndex)
				else
					col += 1
				end
			end
		end
		return model
	end

	local function buildSegment(): Model
		local model = Instance.new("Model")
		model.Name = "Segment"
		local ground = basePart()
		ground.Name = "Ground"
		ground.Material = Enum.Material.SmoothPlastic
		ground.Color = groundColor
		ground.Size = Vector3.new(SEG_LEN, 1.6, SEG_WIDTH)
		ground.CFrame = CFrame.new(SEG_LEN * 0.5, -0.8, 0)
		ground.Parent = model

		local function neonBar(size: Vector3, cf: CFrame, transparency: number)
			local part = basePart()
			part.Material = Enum.Material.Neon
			part.Color = neon
			part.Transparency = transparency
			part.Size = size
			part.CFrame = cf
			part.Parent = model
		end

		local half = SEG_WIDTH * 0.5
		for z = -half + 6, half - 6, 8 do
			neonBar(Vector3.new(SEG_LEN, 0.05, 0.08), CFrame.new(SEG_LEN * 0.5, 0.03, z), 0.42)
		end
		for x = 8, SEG_LEN - 1, 8 do
			neonBar(Vector3.new(0.08, 0.05, SEG_WIDTH), CFrame.new(x, 0.035, 0), 0.62)
		end
		neonBar(Vector3.new(SEG_LEN, 0.1, 0.14), CFrame.new(SEG_LEN * 0.5, 0.08, half - 1.4), 0.08)
		neonBar(Vector3.new(SEG_LEN, 0.1, 0.14), CFrame.new(SEG_LEN * 0.5, 0.08, -half + 1.4), 0.2)
		for x = 18, SEG_LEN, 32 do
			neonBar(Vector3.new(0.16, 18, 0.16), CFrame.new(x, 9, -half + 5), 0.18)
			neonBar(Vector3.new(1.1, 0.12, 0.12), CFrame.new(x, 17.2, -half + 5), 0.28)
		end
		local motes = {
			{ 22, 7, -28 },
			{ 48, 12, -24 },
			{ 74, 5.5, -31 },
		}
		for _, mote in motes do
			neonBar(Vector3.new(0.55, 0.55, 0.55), CFrame.new(mote[1], mote[2], mote[3]), 0.1)
		end
		return model
	end

	local frames = {}
	local frameOffsets = {}
	for name in pairs(DINO_FRAMES) do
		local model = buildDino(name)
		frames[name] = model
		frameOffsets[name] = capture(model)
	end

	local templates = {}
	for name in pairs(Sprites.frames) do
		if not DINO_FRAMES[name] then
			templates[name] = buildObstacle(name)
		end
	end

	local highlight = Instance.new("Highlight")
	highlight.Name = "DinoOutline"
	highlight.FillTransparency = 1
	highlight.OutlineColor = Color3.new(1, 1, 1)
	highlight.OutlineTransparency = 0.18
	highlight.DepthMode = Enum.HighlightDepthMode.Occluded

	local bulb = basePart()
	bulb.Name = "KeyLight"
	bulb.Transparency = 1
	bulb.Size = Vector3.new(0.4, 0.4, 0.4)
	bulb.Parent = folder
	local light = Instance.new("PointLight")
	light.Brightness = 1.7
	light.Range = 32
	light.Color = Color3.fromRGB(214, 224, 255)
	light.Shadows = false
	light.Parent = bulb

	local segments = {}
	for index = 1, SEG_COUNT do
		local model = buildSegment()
		model.Parent = folder
		segments[index] = {
			model = model,
			offsets = capture(model),
			at = math.huge,
		}
	end

	local camera = Workspace.CurrentCamera

	local asteroid = basePart()
	asteroid.Name = "SkyAsteroid"
	asteroid.Material = Enum.Material.Neon
	asteroid.Color = Color3.fromRGB(120, 32, 18)
	asteroid.Size = Vector3.new(48, 40, 46) * (config.scale or 1) * 0.22
	asteroid.Parent = folder
	local asteroidOutline = Instance.new("SelectionBox")
	asteroidOutline.Adornee = asteroid
	asteroidOutline.Color3 = Color3.fromRGB(255, 90, 40)
	asteroidOutline.LineThickness = 0.04
	asteroidOutline.Parent = asteroid

	local trailHost = basePart()
	trailHost.Name = "TrailHost"
	trailHost.Transparency = 1
	trailHost.Size = Vector3.new(0.2, 0.2, 0.2)
	trailHost.Parent = folder
	local a0 = Instance.new("Attachment")
	local a1 = Instance.new("Attachment")
	a0.Position = Vector3.new(0, 0.35, 0.25)
	a1.Position = Vector3.new(0, 0.35, -0.25)
	a0.Parent = trailHost
	a1.Parent = trailHost
	local trail = Instance.new("Trail")
	trail.Name = "Wind"
	trail.Attachment0 = a0
	trail.Attachment1 = a1
	trail.Color = ColorSequence.new(Color3.fromRGB(220, 255, 255), Color3.fromRGB(120, 210, 255))
	trail.Transparency = NumberSequence.new({
		NumberSequenceKeypoint.new(0, 0.15),
		NumberSequenceKeypoint.new(1, 1),
	})
	trail.Lifetime = 0.7
	trail.MinLength = 0.05
	trail.LightEmission = 0.8
	trail.FaceCamera = true
	trail.Parent = trailHost

	local burstPart = basePart()
	burstPart.Name = "Burst"
	burstPart.Transparency = 1
	burstPart.Size = Vector3.new(0.4, 0.4, 0.4)
	burstPart.Parent = folder
	local emitter = Instance.new("ParticleEmitter")
	emitter.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	emitter.Rate = 0
	emitter.Lifetime = NumberRange.new(0.25, 0.45)
	emitter.Speed = NumberRange.new(6, 14)
	emitter.LightEmission = 0.6
	emitter.Color = ColorSequence.new(Color3.fromRGB(230, 245, 255))
	emitter.Size = NumberSequence.new(0.35, 0)
	emitter.Parent = burstPart

	return setmetatable({
		asteroid = asteroid,
		trailHost = trailHost,
		trail = trail,
		burstPart = burstPart,
		emitter = emitter,
		config = config,
		folder = folder,
		frames = frames,
		frameOffsets = frameOffsets,
		templates = templates,
		visuals = {},
		highlight = highlight,
		active = nil :: Model?,
		bulb = bulb,
		segments = segments,
		camera = camera,
	}, RenderAdapter)
end

function RenderAdapter:_showFrame(name: string): Model
	local model = self.frames[name] or self.frames.stand
	if self.active ~= model then
		if self.active then
			self.active.Parent = nil
		end
		model.Parent = self.folder
		self.highlight.Adornee = model
		self.highlight.Parent = model
		self.active = model
	end
	return model
end

function RenderAdapter:_poseDino(snap, model: Model)
	local rows = Sprites.frames[model.Name]
	local stride = self.config.voxel.stride
	local width = #rows[1] * stride
	local height = #rows * stride
	local yaw = snap.visualYaw or 0
	local fx = math.cos(yaw)
	local fz = math.sin(yaw)
	local nose = Vector3.new(fx, 0, fz)
	local up = Vector3.yAxis
	local side = nose:Cross(up)
	if side.Magnitude < 0.001 then
		side = Vector3.xAxis
	end
	local feet = Vector3.new(snap.x, snap.y + (snap.bob or 0), snap.z or 0)
	local pose = CFrame.fromMatrix(feet, nose, up, side)
	local flip = snap.flip or 0
	if flip > 0 then
		local pivot = Vector3.new(width * 0.45, height * 0.35, 0)
		pose = pose * CFrame.new(pivot) * CFrame.Angles(0, 0, -flip * math.pi * 2) * CFrame.new(-pivot)
	end
	place(self.frameOffsets[model.Name], pose)
	local hidden = snap.blink == true
	for _, item in self.frameOffsets[model.Name] do
		item.part.Transparency = if hidden then 0.72 else 0
	end
	self.bulb.CFrame = CFrame.new(feet + nose * (width * 0.45) + Vector3.new(0, height * 0.4, 0))
	if self.trailHost then
		self.trailHost.CFrame = CFrame.new(feet - nose * (width * 0.15) + Vector3.new(0, height * 0.35, 0))
		self.trail.Enabled = snap.phase == "running"
		local hot = snap.boosting or (snap.power or 0) > 0
		self.trail.WidthScale = NumberSequence.new(if hot then 1.4 else 0.7)
	end
end

function RenderAdapter:_syncObstacles(snap)
	local alive = {}
	for _, obstacle in snap.obstacles do
		alive[obstacle.id] = true
		local visual = self.visuals[obstacle.id]
		if not visual then
			visual = {}
			self.visuals[obstacle.id] = visual
		end
		if visual.sprite ~= obstacle.sprite then
			if visual.model then
				visual.model:Destroy()
			end
			local template = self.templates[obstacle.sprite]
			local clone = template:Clone()
			clone.Name = "Obstacle" .. tostring(obstacle.id)
			clone.Parent = self.folder
			visual.model = clone
			visual.offsets = capture(clone)
			visual.sprite = obstacle.sprite
		end
		local yaw = obstacle.yaw or 0
		place(visual.offsets, CFrame.new(obstacle.x, obstacle.y, obstacle.z or 0) * CFrame.Angles(0, -yaw, 0))
	end
	for id, visual in self.visuals do
		if not alive[id] then
			if visual.model then
				visual.model:Destroy()
			end
			self.visuals[id] = nil
		end
	end
end

function RenderAdapter:_syncWorld(snap)
	local fx = snap.forwardX or 1
	local fz = snap.forwardZ or 0
	local base = math.floor(((snap.x * fx + (snap.z or 0) * fz) - SEG_LEN * 2) / SEG_LEN) * SEG_LEN
	local yaw = snap.visualYaw or 0
	for index, segment in self.segments do
		local along = base + (index - 1) * SEG_LEN
		local x = snap.x + fx * (along - (snap.x * fx + (snap.z or 0) * fz))
		local z = (snap.z or 0) + fz * (along - (snap.x * fx + (snap.z or 0) * fz))
		local key = string.format("%d:%d:%.2f", math.floor(x), math.floor(z), yaw)
		if segment.at ~= key then
			place(segment.offsets, CFrame.new(x, 0, z) * CFrame.Angles(0, -yaw, 0))
			segment.at = key
		end
	end
	if self.asteroid then
		local dist = 175 * (self.config.scale or 1)
		self.asteroid.CFrame = CFrame.new(snap.x + fx * dist * 0.82 + fz * dist * 0.42, 30 * (self.config.scale or 1) * 0.35, (snap.z or 0) + fz * dist * 0.82 - fx * dist * 0.42)
			* CFrame.Angles(0.2, os.clock() * 0.15, 0.1)
	end
end

function RenderAdapter:_aimCamera(snap, view)
	local camera = self.camera or Workspace.CurrentCamera
	self.camera = camera
	if not camera then
		return
	end
	local chase = self.config.web and self.config.web.chase
	local scale = self.config.scale or 1
	local yaw = snap.visualYaw or 0
	local fx = math.cos(yaw)
	local fz = math.sin(yaw)
	local back = (if chase then chase.back else 8.2) * scale
	local height = (if chase then chase.height else 3.35) * scale
	local side = (if chase then chase.side else 2.6) * scale
	local lookAhead = (if chase then chase.lookAhead else 8.4) * scale
	local lookUp = (if chase then chase.lookHeight else 1.15) * scale
	local focus = Vector3.new(snap.x + fx * lookAhead, snap.y + (snap.bob or 0) + lookUp, (snap.z or 0) + fz * lookAhead)
	local origin = Vector3.new(
		snap.x - fx * back + fz * side,
		snap.y + height,
		(snap.z or 0) - fz * back - fx * side
	)
	local cf = CFrame.lookAt(origin, focus)
	local holeCenter = view.y + view.h * 0.5
	local delta = 0.5 - holeCenter
	local fov = if chase then chase.fov else 50
	if snap.boosting then
		fov += 3
	elseif snap.slowing then
		fov -= 1.5
	end
	cf = cf * CFrame.Angles(delta * math.rad(fov) * 0.92, 0, 0)
	if snap.shake > 0 then
		local mag = snap.shake * 0.32
		local t = os.clock() * 38
		cf = cf * CFrame.new(math.sin(t) * mag, math.cos(t * 1.37) * mag * 0.6, 0)
	end
	camera.CameraType = Enum.CameraType.Scriptable
	camera.FieldOfView = fov
	camera.CFrame = cf
end

function RenderAdapter:_burst(snap, kind: string)
	if not self.burstPart or not self.emitter then
		return
	end
	self.burstPart.CFrame = CFrame.new(snap.x, snap.y + 1.2, snap.z or 0)
	self.emitter.Color = ColorSequence.new(if kind == "hurt" then Color3.fromRGB(255, 150, 140) else Color3.fromRGB(230, 245, 255))
	self.emitter:Emit(if kind == "hurt" then 16 else 10)
end

function RenderAdapter:draw(snap, view)
	local model = self:_showFrame(snap.frame)
	self:_poseDino(snap, model)
	self:_syncObstacles(snap)
	self:_syncWorld(snap)
	if snap.cue == "hurt" or snap.cue == "land" then
		self:_burst(snap, snap.cue)
	end
	self:_aimCamera(snap, view)
end

return RenderAdapter
