-- Hides the default avatar and turns the place into a black stage.
-- Runs on the server so lighting replicates to every client.

local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local StarterPlayer = game:GetService("StarterPlayer")
local Workspace = game:GetService("Workspace")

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
	Lighting.Brightness = 1
	Lighting.Ambient = Color3.new(0.42, 0.42, 0.48)
	Lighting.OutdoorAmbient = Color3.new(0.3, 0.3, 0.36)
	Lighting.EnvironmentDiffuseScale = 0
	Lighting.EnvironmentSpecularScale = 0
	Lighting.GlobalShadows = false
	Lighting.FogColor = Color3.new(0, 0, 0)
	Lighting.FogStart = 360
	Lighting.FogEnd = 1100
	pcall(function()
		Lighting.Technology = Enum.Technology.ShadowMap
	end)
	if not Lighting:FindFirstChild("DinoBloom") then
		local bloom = Instance.new("BloomEffect")
		bloom.Name = "DinoBloom"
		bloom.Intensity = 0.4
		bloom.Size = 22
		bloom.Threshold = 0.82
		bloom.Parent = Lighting
	end
	local atmosphere = Lighting:FindFirstChild("DinoAtmosphere")
	if not atmosphere then
		atmosphere = Instance.new("Atmosphere")
		atmosphere.Name = "DinoAtmosphere"
		atmosphere.Offset = 0.15
		atmosphere.Color = Color3.new(0, 0, 0)
		atmosphere.Decay = Color3.fromRGB(40, 20, 16)
		atmosphere.Glare = 0
		atmosphere.Parent = Lighting
	end
	atmosphere.Density = 0.06
	atmosphere.Haze = 0
	if not Lighting:FindFirstChild("DinoGrade") then
		local grade = Instance.new("ColorCorrectionEffect")
		grade.Name = "DinoGrade"
		grade.Brightness = -0.02
		grade.Contrast = 0.14
		grade.Saturation = -0.12
		grade.Parent = Lighting
	end
end

local function stripCharacter(player: Player)
	player.CharacterAdded:Connect(function(character)
		character:Destroy()
	end)
	if player.Character then
		player.Character:Destroy()
	end
end

function PlaceSetup.start()
	StarterPlayer.CharacterAutoLoads = false
	wipeDefaultInstances()
	applyLighting()
	for _, player in Players:GetPlayers() do
		stripCharacter(player)
	end
	Players.PlayerAdded:Connect(stripCharacter)
end

return PlaceSetup
