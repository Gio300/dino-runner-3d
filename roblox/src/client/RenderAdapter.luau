-- Turns a sim snapshot into parts, neon, and a scripted camera.
-- Static geometry lives in the Rojo project (Workspace and ReplicatedStorage.Templates)
-- so Studio edit mode shows the stage. This script clones those models and poses them.

local Workspace = game:GetService("Workspace")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Sprites = require(Shared:WaitForChild("Sprites"))
local Heading = require(Shared:WaitForChild("Heading"))

local DINO_FRAMES = { "stand", "run1", "run2", "duck1", "duck2" }

local SEG_LEN = 96
local MAX_CORNERS = 6

-- Matches the SkyAsteroid WorldPivot written by tools/build_models.py.
local ASTEROID_AHEAD = 240
local ASTEROID_HEIGHT = 145
local ASTEROID_LATERAL = 130

local RenderAdapter = {}
RenderAdapter.__index = RenderAdapter

local function capture(model: Instance)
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

local function solidifyBeds(root: Instance?)
	if not root then
		return
	end
	for _, descendant in root:GetDescendants() do
		local floor = string.find(descendant.Name, "Bed", 1, true) ~= nil
			or descendant.Name == "Incoming"
			or descendant.Name == "Outgoing"
		if descendant:IsA("BasePart") and floor then
			descendant.CanCollide = true
			descendant.CanTouch = true
			descendant.CanQuery = true
			descendant.Anchored = true
		end
	end
end

local function armHazard(model: Instance)
	model:SetAttribute("Hazard", true)
	for _, descendant in model:GetDescendants() do
		if descendant:IsA("BasePart") then
			descendant.Anchored = true
			descendant.CanCollide = true
			descendant.CanTouch = true
			descendant.CanQuery = true
			descendant.CollisionGroup = "Hazard"
			descendant:SetAttribute("Hazard", true)
		end
	end
end

local function hideShowcase(root: Instance?)
	if not root then
		return
	end
	for _, descendant in root:GetDescendants() do
		if descendant:IsA("BasePart") then
			descendant.LocalTransparencyModifier = 1
		elseif descendant:IsA("Highlight") or descendant:IsA("Light") or descendant:IsA("ParticleEmitter") then
			descendant:Destroy()
		end
	end
	-- Local to this client. Edit mode is a different session, so Stop restores it.
	pcall(function()
		root.Parent = nil
	end)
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

function RenderAdapter.mount(config)
	local templates = ReplicatedStorage:WaitForChild("Templates")
	local dinoTemplates = templates:WaitForChild("Dino")
	local obstacleFolder = templates:WaitForChild("Obstacles")
	local trackFolder = templates:WaitForChild("Track")

	local folder = Instance.new("Folder")
	folder.Name = "DinoRunnerVisuals"
	folder.Parent = Workspace

	-- The authored runway stays and becomes the floor the Humanoid walks on.
	-- Preview cacti are removed so the spawned physics cacti are the only ones.
	local stage = Workspace:FindFirstChild("Stage")
	if stage then
		solidifyBeds(stage:FindFirstChild("Runway"))
		hideShowcase(stage:FindFirstChild("Preview"))
	end
	hideShowcase(Workspace:FindFirstChild("Dino"))
	hideShowcase(Workspace:FindFirstChild("SkyAsteroid"))
	local world = Workspace:FindFirstChild("World")
	local worldOffsets = nil
	if world then
		local debris = world:FindFirstChild("Debris")
		if debris then
			debris:Destroy()
		end
		worldOffsets = capture(world)
	end

	local frames = {}
	local frameOffsets = {}
	for _, name in DINO_FRAMES do
		local template = dinoTemplates:WaitForChild(name)
		local model = template:Clone()
		model.Name = name
		frames[name] = model
		frameOffsets[name] = capture(model)
	end

	local obstacleTemplates = {}
	for _, child in obstacleFolder:GetChildren() do
		if child:IsA("Model") then
			obstacleTemplates[child.Name] = child
		end
	end

	local segmentTemplate = trackFolder:WaitForChild("Segment")

	local cornerTemplates = {
		CornerLeft = trackFolder:WaitForChild("CornerLeft"),
		CornerRight = trackFolder:WaitForChild("CornerRight"),
	}

	local asteroid = templates:WaitForChild("SkyAsteroid"):Clone()
	asteroid.Name = "SkyAsteroid"
	asteroid.Parent = folder
	local asteroidOffsets = capture(asteroid)

	local bulb = basePart()
	bulb.Name = "KeyLight"
	bulb.Transparency = 1
	bulb.Size = Vector3.new(0.4, 0.4, 0.4)
	bulb.Parent = folder
	local light = Instance.new("PointLight")
	light.Brightness = 2.2
	light.Range = 36
	light.Color = Color3.fromRGB(186, 214, 255)
	light.Shadows = false
	light.Parent = bulb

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
		config = config,
		folder = folder,
		frames = frames,
		frameOffsets = frameOffsets,
		obstacleTemplates = obstacleTemplates,
		visuals = {},
		active = nil :: Model?,
		bulb = bulb,
		segmentTemplate = segmentTemplate,
		groundSlots = {},
		useCharacter = true,
		cornerTemplates = cornerTemplates,
		corners = {},
		lastFacing = nil :: number?,
		asteroid = asteroid,
		asteroidOffsets = asteroidOffsets,
		worldOffsets = worldOffsets,
		trailHost = trailHost,
		trail = trail,
		burstPart = burstPart,
		emitter = emitter,
		camera = Workspace.CurrentCamera,
	}, RenderAdapter)
end

function RenderAdapter:_showFrame(name: string): Model
	local model = self.frames[name] or self.frames.stand
	if self.active ~= model then
		if self.active then
			self.active.Parent = nil
		end
		model.Parent = self.folder
		self.active = model
	end
	return model
end

function RenderAdapter:_poseDino(snap, frameName: string)
	local rows = Sprites.frames[frameName]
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
	place(self.frameOffsets[frameName], pose)
	local hidden = snap.blink == true
	for _, item in self.frameOffsets[frameName] do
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
			local template = self.obstacleTemplates[obstacle.sprite]
			if not template then
				continue
			end
			local clone = template:Clone()
			clone.Name = "Obstacle" .. tostring(obstacle.id)
			clone.Parent = self.folder
			armHazard(clone)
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

function RenderAdapter:_clearCorners()
	for _, entry in self.corners do
		entry.model:Destroy()
	end
	table.clear(self.corners)
end

function RenderAdapter:_dropCorner(kind: string, snap, fromFacing: number)
	local template = self.cornerTemplates[kind]
	if not template then
		return
	end
	while #self.corners >= MAX_CORNERS do
		local old = table.remove(self.corners, 1)
		old.model:Destroy()
	end
	local model = template:Clone()
	model.Name = kind
	model.Parent = self.folder
	solidifyBeds(model)
	local yaw = Heading.yaw(fromFacing)
	place(capture(model), CFrame.new(snap.x, 0, snap.z or 0) * CFrame.Angles(0, -yaw, 0))
	table.insert(self.corners, { model = model })
end

function RenderAdapter:_syncCorners(snap)
	local facing = snap.facing or 0
	local atOrigin = math.abs(snap.x) + math.abs(snap.z or 0) < 0.1 and (snap.distance or 0) < 0.05
	if snap.phase ~= "running" or atOrigin then
		if snap.phase == "ready" or atOrigin then
			self:_clearCorners()
		end
		self.lastFacing = facing
		return
	end
	local previous = self.lastFacing
	self.lastFacing = facing
	if previous == nil or previous == facing then
		return
	end
	local delta = Heading.wrap(facing - previous)
	local kind = if delta == 1 then "CornerLeft" elseif delta == 3 then "CornerRight" else nil
	if kind then
		self:_dropCorner(kind, snap, previous)
	end
end

function RenderAdapter:_ensureGround(snap)
	if not self.segmentTemplate then
		return
	end
	local fx = snap.forwardX or 1
	local fz = snap.forwardZ or 0
	local facing = snap.facing or 0
	local along = snap.x * fx + (snap.z or 0) * fz
	local slot = math.floor(along / SEG_LEN)
	local yaw = snap.heading or 0
	for offset = -1, 4 do
		local index = slot + offset
		-- The authored runway already covers the opening straight.
		if facing == 0 and index * SEG_LEN < 180 then
			continue
		end
		local key = tostring(facing) .. ":" .. tostring(index)
		if self.groundSlots[key] then
			continue
		end
		local alongSlot = index * SEG_LEN
		local x = snap.x + fx * (alongSlot - along)
		local z = (snap.z or 0) + fz * (alongSlot - along)
		local model = self.segmentTemplate:Clone()
		model.Name = "Segment"
		model.Parent = self.folder
		solidifyBeds(model)
		place(capture(model), CFrame.new(x, 0, z) * CFrame.Angles(0, -yaw, 0))
		self.groundSlots[key] = { model = model, x = x, z = z }
	end
	for key, slot in self.groundSlots do
		local dx = slot.x - snap.x
		local dz = slot.z - snap.z
		if dx * dx + dz * dz > 420 * 420 then
			slot.model:Destroy()
			self.groundSlots[key] = nil
		end
	end
end

function RenderAdapter:_syncWorld(snap)
	local fx = snap.forwardX or 1
	local fz = snap.forwardZ or 0
	self:_syncCorners(snap)
	self:_ensureGround(snap)
	if self.worldOffsets then
		local dress = CFrame.new(snap.x, 0, snap.z or 0) * CFrame.Angles(0, -(snap.visualYaw or 0), 0)
		place(self.worldOffsets, dress)
	end
	if self.asteroidOffsets then
		local lx, lz = -fz, fx
		local pos = Vector3.new(
			snap.x + fx * ASTEROID_AHEAD + lx * ASTEROID_LATERAL,
			ASTEROID_HEIGHT,
			(snap.z or 0) + fz * ASTEROID_AHEAD + lz * ASTEROID_LATERAL
		)
		local spin = CFrame.Angles(0.15, os.clock() * 0.08, 0.08)
		place(self.asteroidOffsets, CFrame.new(pos) * spin)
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

function RenderAdapter:_followRig(snap)
	local yaw = snap.visualYaw or 0
	local fx = math.cos(yaw)
	local fz = math.sin(yaw)
	local feet = Vector3.new(snap.x, snap.y + (snap.bob or 0), snap.z or 0)
	local nose = Vector3.new(fx, 0, fz)
	self.bulb.CFrame = CFrame.new(feet + nose * 4 + Vector3.new(0, 4, 0))
	if self.trailHost then
		self.trailHost.CFrame = CFrame.new(feet - nose * 1.2 + Vector3.new(0, 2.2, 0))
		self.trail.Enabled = snap.phase == "running"
		local hot = snap.boosting or (snap.power or 0) > 0
		self.trail.WidthScale = NumberSequence.new(if hot then 1.4 else 0.7)
	end
end

function RenderAdapter:draw(snap, view)
	if self.useCharacter then
		self:_followRig(snap)
	else
		local frameName = snap.frame or "stand"
		if not self.frames[frameName] then
			frameName = "stand"
		end
		self:_showFrame(frameName)
		self:_poseDino(snap, frameName)
	end
	self:_syncObstacles(snap)
	self:_syncWorld(snap)
	if snap.cue == "hurt" or snap.cue == "land" then
		self:_burst(snap, snap.cue)
	end
	self:_aimCamera(snap, view)
end

return RenderAdapter
