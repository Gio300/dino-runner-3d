-- Builds the voxel T-rex as a StarterCharacter: Humanoid + HumanoidRootPart,
-- with the original gray voxels welded on, massless and non-colliding.

local PhysicsService = game:GetService("PhysicsService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterPlayer = game:GetService("StarterPlayer")

local CharacterRig = {}

local HIP = 0.5
local ROOT_HEIGHT = 2
-- Bottom of the root sits HipHeight above the floor, so the voxel feet
-- (local y = 0) need to drop by HipHeight plus half the root.
local VISUAL_DROP = HIP + ROOT_HEIGHT * 0.5
local FRAMES = { "stand", "run1", "run2", "duck1", "duck2" }

local function ensureGroup(name: string)
	pcall(function()
		PhysicsService:RegisterCollisionGroup(name)
	end)
end

function CharacterRig.installCollisionGroups()
	ensureGroup("Dino")
	ensureGroup("DinoPass")
	ensureGroup("Hazard")
	PhysicsService:CollisionGroupSetCollidable("Dino", "Hazard", true)
	PhysicsService:CollisionGroupSetCollidable("DinoPass", "Hazard", false)
	PhysicsService:CollisionGroupSetCollidable("Dino", "Default", true)
	PhysicsService:CollisionGroupSetCollidable("DinoPass", "Default", true)
end

local function weldParts(template: Model, visual: BasePart, visible: boolean)
	local model = template:Clone()
	model.Parent = visual.Parent
	for _, descendant in model:GetDescendants() do
		if descendant:IsA("BasePart") then
			local localCf = descendant.CFrame
			descendant.Anchored = false
			descendant.Massless = true
			descendant.CanCollide = false
			descendant.CanTouch = false
			descendant.CanQuery = false
			descendant.Transparency = if visible then descendant.Transparency else 1
			descendant.CFrame = visual.CFrame * localCf
			local weld = Instance.new("WeldConstraint")
			weld.Part0 = visual
			weld.Part1 = descendant
			weld.Parent = descendant
		end
	end
	model:SetAttribute("FrameVisible", visible)
	return model
end

function CharacterRig.build(): Model
	local templates = ReplicatedStorage:WaitForChild("Templates"):WaitForChild("Dino")

	local character = Instance.new("Model")
	character.Name = "StarterCharacter"

	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = Vector3.new(3, ROOT_HEIGHT, 3.2)
	root.Transparency = 1
	root.CanCollide = true
	root.Anchored = false
	root.CollisionGroup = "Dino"
	root.CFrame = CFrame.new(0, VISUAL_DROP, 0)
	root.Parent = character

	local head = Instance.new("Part")
	head.Name = "Head"
	head.Size = Vector3.new(1, 1, 1)
	head.Transparency = 1
	head.CanCollide = false
	head.Massless = true
	head.CFrame = root.CFrame * CFrame.new(0, 1.2, 0)
	head.Parent = character
	local headWeld = Instance.new("WeldConstraint")
	headWeld.Part0 = root
	headWeld.Part1 = head
	headWeld.Parent = head

	local hitbox = Instance.new("Part")
	hitbox.Name = "Hitbox"
	hitbox.Size = Vector3.new(6.5, 8, 3.2)
	hitbox.Transparency = 1
	hitbox.CanCollide = false
	hitbox.CanTouch = true
	hitbox.CanQuery = true
	hitbox.Massless = true
	hitbox.CFrame = root.CFrame * CFrame.new(1.4, 1.6, 0)
	hitbox.Parent = character
	local hitWeld = Instance.new("WeldConstraint")
	hitWeld.Part0 = root
	hitWeld.Part1 = hitbox
	hitWeld.Parent = hitbox

	local visual = Instance.new("Part")
	visual.Name = "VisualRoot"
	visual.Size = Vector3.new(0.4, 0.4, 0.4)
	visual.Transparency = 1
	visual.CanCollide = false
	visual.CanQuery = false
	visual.CanTouch = false
	visual.Massless = true
	visual.CFrame = root.CFrame * CFrame.new(0, -VISUAL_DROP, 0)
	visual.Parent = character
	local motor = Instance.new("Motor6D")
	motor.Name = "VisualMotor"
	motor.Part0 = root
	motor.Part1 = visual
	motor.C0 = CFrame.new(0, -VISUAL_DROP, 0)
	motor.Parent = visual

	local frames = Instance.new("Folder")
	frames.Name = "Frames"
	frames.Parent = character
	for _, name in FRAMES do
		local template = templates:WaitForChild(name)
		local frame = weldParts(template, visual, name == "stand")
		frame.Name = name
		frame.Parent = frames
	end

	local humanoid = Instance.new("Humanoid")
	humanoid.Name = "Humanoid"
	humanoid.AutomaticScalingEnabled = false
	pcall(function()
		humanoid.RequiresNeck = false
	end)
	humanoid.AutoRotate = false
	humanoid.BreakJointsOnDeath = false
	humanoid.HipHeight = HIP
	humanoid.WalkSpeed = 26
	humanoid.UseJumpPower = false
	humanoid.JumpHeight = 13.5
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	humanoid.Parent = character

	character.PrimaryPart = root
	return character
end

function CharacterRig.install()
	CharacterRig.installCollisionGroups()
	local existing = StarterPlayer:FindFirstChild("StarterCharacter")
	if existing then
		existing:Destroy()
	end
	local character = CharacterRig.build()
	character.Parent = StarterPlayer
end

return CharacterRig
