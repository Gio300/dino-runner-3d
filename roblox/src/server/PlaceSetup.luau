-- Hides the default avatar and turns the place into a black stage.
-- Runs on the server so lighting replicates to every client.

local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local StarterPlayer = game:GetService("StarterPlayer")
local Workspace = game:GetService("Workspace")

local CharacterRig = require(script.Parent:WaitForChild("CharacterRig"))
local TrackFloor = require(script.Parent:WaitForChild("TrackFloor"))

local PlaceSetup = {}

local function wipeDefaultInstances()
	-- Stage, Dino, SkyAsteroid, and DinoSky are authored in the Rojo project
	-- so they show up in edit mode. Only the stock baseplate is removed.
	for _, child in Workspace:GetChildren() do
		if child.Name == "Baseplate" then
			child:Destroy()
		end
	end
	pcall(function()
		Workspace.Terrain:Clear()
	end)
end

local function applyLighting()
	Lighting.ClockTime = 0
	Lighting.Brightness = 2
	Lighting.Ambient = Color3.new(0.3, 0.32, 0.38)
	Lighting.OutdoorAmbient = Color3.new(0.18, 0.2, 0.26)
	Lighting.EnvironmentDiffuseScale = 0
	Lighting.EnvironmentSpecularScale = 0
	Lighting.GlobalShadows = false
	Lighting.FogColor = Color3.new(0.01, 0.016, 0.03)
	Lighting.FogStart = 110
	Lighting.FogEnd = 460
	pcall(function()
		Lighting.Technology = Enum.Technology.ShadowMap
	end)
	local bloom = Lighting:FindFirstChild("DinoBloom")
	if not bloom then
		bloom = Instance.new("BloomEffect")
		bloom.Name = "DinoBloom"
		bloom.Parent = Lighting
	end
	bloom.Intensity = 0.62
	bloom.Size = 24
	bloom.Threshold = 0.72
	local atmosphere = Lighting:FindFirstChild("DinoAtmosphere")
	if not atmosphere then
		atmosphere = Instance.new("Atmosphere")
		atmosphere.Name = "DinoAtmosphere"
		atmosphere.Parent = Lighting
	end
	atmosphere.Density = 0.22
	atmosphere.Offset = 0.12
	atmosphere.Color = Color3.new(0.02, 0.03, 0.05)
	atmosphere.Decay = Color3.new(0.04, 0.08, 0.14)
	atmosphere.Glare = 0.08
	atmosphere.Haze = 0.45
	local grade = Lighting:FindFirstChild("DinoGrade")
	if not grade then
		grade = Instance.new("ColorCorrectionEffect")
		grade.Name = "DinoGrade"
		grade.Parent = Lighting
	end
	grade.Brightness = 0.04
	grade.Contrast = 0.22
	grade.Saturation = 0.06
	grade.TintColor = Color3.new(0.9, 0.95, 1)
end

local function ownCharacter(player: Player)
	player.CharacterAdded:Connect(function(character)
		local root = character:WaitForChild("HumanoidRootPart") :: BasePart
		-- Past the start arch, so the chase camera is not inside the gate.
		root.CFrame = CFrame.lookAt(TrackFloor.SPAWN, TrackFloor.SPAWN + Vector3.new(1, 0, 0))
		root.AssemblyLinearVelocity = Vector3.zero
		task.defer(function()
			if root.Parent then
				root.CFrame = CFrame.lookAt(TrackFloor.SPAWN, TrackFloor.SPAWN + Vector3.new(1, 0, 0))
				root.AssemblyLinearVelocity = Vector3.zero
				pcall(function()
					root:SetNetworkOwner(player)
				end)
			end
		end)
	end)
end

function PlaceSetup.start()
	-- The dino is the player character. Scriptable movement is already set on
	-- StarterPlayer so ControlModule does not fight Humanoid:Move.
	Players.RespawnTime = 1e6
	TrackFloor.start()
	CharacterRig.install()
	StarterPlayer.CharacterAutoLoads = true
	wipeDefaultInstances()
	applyLighting()
	for _, player in Players:GetPlayers() do
		ownCharacter(player)
		player:LoadCharacter()
	end
	Players.PlayerAdded:Connect(function(player)
		ownCharacter(player)
	end)
end

return PlaceSetup
