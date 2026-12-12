-- Drives the dino Humanoid. Auto-run is Humanoid:Move along the facing.
-- Jump, duck, boost and 90 degree turns are modifiers on that Humanoid.
-- Crashes come from Touched and GetPartsInPart, not from the sim AABB.

local Players = game:GetService("Players")
local Workspace = game:GetService("Workspace")

local Heading = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Heading"))

local Rider = {}
Rider.__index = Rider

local HIP_STAND = 0.5
local HIP_DUCK = 0.15
local VISUAL_DROP = 1.5
local HIT_STAND = Vector3.new(6.5, 8, 3.2)
local HIT_DUCK = Vector3.new(7.2, 3.2, 3.2)

local function flatSpeed(root: BasePart): number
	local v = root.AssemblyLinearVelocity
	return Vector3.new(v.X, 0, v.Z).Magnitude
end

local function groundedState(state: Enum.HumanoidStateType): boolean
	return state == Enum.HumanoidStateType.Running
		or state == Enum.HumanoidStateType.RunningNoPhysics
		or state == Enum.HumanoidStateType.Landed
		or state == Enum.HumanoidStateType.Climbing
end

function Rider.mount(sim, config)
	local self = setmetatable({
		sim = sim,
		config = config,
		player = Players.LocalPlayer,
		character = nil :: Model?,
		humanoid = nil :: Humanoid?,
		root = nil :: BasePart?,
		hitbox = nil :: BasePart?,
		motor = nil :: Motor6D?,
		appliedFacing = 0,
		shown = "",
		died = false,
		hopCut = false,
		overlap = OverlapParams.new(),
	}, Rider)
	self.overlap.FilterType = Enum.RaycastFilterType.Exclude
	self:_bind(self.player.Character or self.player.CharacterAdded:Wait())
	self.player.CharacterAdded:Connect(function(character)
		self:_bind(character)
	end)
	return self
end

function Rider:_bind(character: Model)
	local humanoid = character:WaitForChild("Humanoid") :: Humanoid
	local root = character:WaitForChild("HumanoidRootPart") :: BasePart
	self.character = character
	self.humanoid = humanoid
	self.root = root
	self.hitbox = character:FindFirstChild("Hitbox") :: BasePart?
	self.motor = character:FindFirstChild("VisualMotor", true) :: Motor6D?
	self.appliedFacing = 0
	self.shown = ""
	self.died = false
	self.overlap.FilterDescendantsInstances = { character }
	root.CollisionGroup = "Dino"
	humanoid.StateChanged:Connect(function(_old, new)
		if new == Enum.HumanoidStateType.Landed then
			self.sim.cued:fire("land")
		elseif new == Enum.HumanoidStateType.Dead then
			self.died = true
		end
	end)
	local function onTouch(part: BasePart)
		if part:GetAttribute("Hazard") == true then
			self.sim:notifyHit()
			local model = part:FindFirstAncestorOfClass("Model")
			if model and model:GetAttribute("Hazard") == true then
				for _, descendant in model:GetDescendants() do
					if descendant:IsA("BasePart") then
						descendant.CanCollide = false
					end
				end
			end
		end
	end
	root.Touched:Connect(onTouch)
	if self.hitbox then
		self.hitbox.Touched:Connect(onTouch)
	end
end

function Rider:_sample()
	local root = self.root
	local humanoid = self.humanoid
	if not root or not humanoid or humanoid.Health <= 0 then
		return {
			x = self.sim.x,
			y = self.sim.y,
			z = self.sim.z,
			grounded = false,
			speed = 0,
		}
	end
	local hip = humanoid.HipHeight
	return {
		x = root.Position.X,
		y = root.Position.Y - hip,
		z = root.Position.Z,
		grounded = groundedState(humanoid:GetState()),
		speed = flatSpeed(root),
	}
end

function Rider:_face(facing: number)
	local root = self.root
	if not root or facing == self.appliedFacing then
		return
	end
	local fx, fz = Heading.forward(facing)
	root.CFrame = CFrame.lookAt(root.Position, root.Position + Vector3.new(fx, 0, fz))
	self.appliedFacing = facing
end

function Rider:_showFrame(name: string, blink: boolean)
	local character = self.character
	if not character then
		return
	end
	local frames = character:FindFirstChild("Frames")
	if not frames then
		return
	end
	if self.shown == name and not blink then
		return
	end
	self.shown = if blink then "" else name
	for _, frame in frames:GetChildren() do
		local show = frame.Name == name
		for _, descendant in frame:GetDescendants() do
			if descendant:IsA("BasePart") and descendant.Name ~= "HumanoidRootPart" then
				descendant.Transparency = if show then (if blink then 0.72 else 0) else 1
			elseif descendant:IsA("Highlight") then
				descendant.Enabled = show and not blink
			end
		end
	end
end

function Rider:_flip(amount: number)
	local motor = self.motor
	if not motor then
		return
	end
	local spin = if amount > 0 then CFrame.Angles(0, 0, -amount * math.pi * 2) else CFrame.new()
	motor.C0 = CFrame.new(0, -VISUAL_DROP, 0) * spin
end

function Rider:update(dt: number)
	local humanoid = self.humanoid
	local root = self.root
	local sim = self.sim
	if not humanoid or not root or humanoid.Parent == nil then
		return sim:pushNative(dt, self:_sample())
	end
	local sample = self:_sample()
	if sim.phase == "running" then
		sample.speed = humanoid.WalkSpeed
	end
	local web = self.config.web
	local scale = self.config.scale
	local studs = scale * web.physics.baseSpeed
	if sim.intro and sim.intro > 0 then
		local t = 1 - sim.intro / web.physics.intro
		studs = scale * web.physics.baseSpeed * math.max(0.35, t)
	end
	if sim.boosting then
		studs = scale * web.physics.boostSpeed
	end
	sample.speed = studs
	local snap = sim:pushNative(dt, sample)

	if snap.phase == "dead" then
		humanoid:Move(Vector3.zero, false)
		if humanoid.Health > 0 and not self.died then
			humanoid.Health = 0
		end
		return snap
	end

	local ducking = snap.ducking == true
	humanoid.HipHeight = if ducking then HIP_DUCK else HIP_STAND
	if self.hitbox then
		self.hitbox.Size = if ducking then HIT_DUCK else HIT_STAND
	end
	root.CollisionGroup = if snap.blink then "DinoPass" else "Dino"

	if snap.phase == "running" and not snap.paused then
		local fx, fz = Heading.forward(snap.facing or 0)
		humanoid.WalkSpeed = studs
		humanoid:Move(Vector3.new(fx, 0, fz), false)
		self:_face(snap.facing or 0)
	else
		humanoid:Move(Vector3.zero, false)
		humanoid.WalkSpeed = 0
	end

	local action = sim.nativeAction
	if action == "jump" or action == "power" then
		local height = (web.physics.jumpV * web.physics.jumpV) / (2 * web.physics.gravity)
		if action == "power" then
			height *= web.stamina.powerMul * web.stamina.powerMul
		end
		humanoid.JumpHeight = height * scale
		humanoid:ChangeState(Enum.HumanoidStateType.Jumping)
		humanoid.Jump = true
		self.hopCut = false
	elseif action == "double" then
		local vy = scale * web.physics.jumpV * 0.92
		local velocity = root.AssemblyLinearVelocity
		root.AssemblyLinearVelocity = Vector3.new(velocity.X, vy, velocity.Z)
		self.hopCut = true
	elseif not sim.jumpHeld and not self.hopCut and root.AssemblyLinearVelocity.Y > 2 and not snap.boosting then
		local velocity = root.AssemblyLinearVelocity
		root.AssemblyLinearVelocity = Vector3.new(velocity.X, velocity.Y * web.physics.shortHop, velocity.Z)
		self.hopCut = true
	end
	if sample.grounded then
		self.hopCut = false
	end
	if ducking and not sample.grounded and root.AssemblyLinearVelocity.Y < 0 then
		local velocity = root.AssemblyLinearVelocity
		root.AssemblyLinearVelocity = Vector3.new(velocity.X, velocity.Y - 40 * dt, velocity.Z)
	end

	self:_showFrame(snap.frame or "stand", snap.blink == true)
	self:_flip(snap.flip or 0)

	if self.hitbox and snap.phase == "running" then
		for _, part in Workspace:GetPartsInPart(self.hitbox, self.overlap) do
			if part:GetAttribute("Hazard") == true then
				sim:notifyHit()
				local model = part:FindFirstAncestorOfClass("Model")
				if model then
					for _, descendant in model:GetDescendants() do
						if descendant:IsA("BasePart") then
							descendant.CanCollide = false
						end
					end
				end
				break
			end
		end
	end
	-- A deep fall is corrected on the server (TrackFloor resets Y < -50 onto the lane).
	-- Do not zero Humanoid health here; that was turning a missed floor into a death.
	return snap
end

function Rider:respawn()
	self.died = false
	self.player:LoadCharacter()
end

return Rider
