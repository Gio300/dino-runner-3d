-- Client driver. Owns the simulator and pushes its snapshot to the renderer and the bus.
-- Input, the console, audio, and saving talk through Bus so they can be replaced.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")

local Shared = ReplicatedStorage:WaitForChild("Shared")
local Bus = require(Shared:WaitForChild("Bus"))
local Config = require(Shared:WaitForChild("Config"))
local Sim = require(Shared:WaitForChild("Sim"))

local RenderAdapter = require(script.Parent:WaitForChild("RenderAdapter"))
local InputAdapter = require(script.Parent:WaitForChild("InputAdapter"))
local AudioAdapter = require(script.Parent:WaitForChild("AudioAdapter"))
local SettingsAdapter = require(script.Parent:WaitForChild("SettingsAdapter"))

local camera = workspace.CurrentCamera
if camera then
	camera.CameraType = Enum.CameraType.Scriptable
	camera.FieldOfView = Config.camera.fov
	camera.CFrame = CFrame.lookAt(
		Vector3.new(Config.camera.back, Config.camera.up, Config.camera.side),
		Vector3.new(Config.camera.lookAhead, Config.camera.lookUp, 0)
	)
end

local sim = Sim.new(Config)
local render = RenderAdapter.mount(Config)
local audio = AudioAdapter.mount(Bus)
local settings = SettingsAdapter.mount(Bus)
InputAdapter.bind(Bus)

Bus.command:connect(function(cmd)
	if cmd.kind == "pause" then
		Bus.paused = not Bus.paused
		sim:setPaused(Bus.paused)
	elseif cmd.kind == "restart" then
		Bus.paused = false
		sim:setPaused(false)
		sim:restartToReady()
	elseif cmd.kind == "cue" and type(cmd.name) == "string" then
		audio:play(cmd.name)
	end
end)

sim.cued:connect(function(name)
	audio:play(name)
end)

sim.gameOver:connect(function(score)
	task.spawn(function()
		local official = settings:submitScore(score)
		if official then
			sim:setHighScore(official)
		end
	end)
end)

local function hideCore()
	for _ = 1, 8 do
		local ok = pcall(function()
			StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.Backpack, false)
			StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.Health, false)
			StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, false)
			StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.EmotesMenu, false)
			StarterGui:SetCore("ResetButtonCallback", false)
		end)
		if ok then
			return
		end
		task.wait(0.25)
	end
end

local function disableDefaultControls()
	local player = Players.LocalPlayer
	local scripts = player:FindFirstChild("PlayerScripts")
	if not scripts then
		return
	end
	local moduleScript = scripts:FindFirstChild("PlayerModule")
	if not moduleScript then
		return
	end
	local ok, playerModule = pcall(require, moduleScript)
	if ok and type(playerModule.GetControls) == "function" then
		local controlsOk, controls = pcall(function()
			return playerModule:GetControls()
		end)
		if controlsOk and controls then
			pcall(function()
				controls:Disable()
			end)
		end
	end
end

task.spawn(function()
	hideCore()
	disableDefaultControls()
	local profile = settings:load()
	if profile then
		if type(profile.highScore) == "number" then
			sim:setHighScore(profile.highScore)
		end
		settings:applyLoaded(profile)
	end
end)

RunService:BindToRenderStep("DinoRunner", Enum.RenderPriority.Camera.Value + 1, function(dt)
	dt = math.clamp(dt, 0, 1 / 20)
	if Bus.consumeJump() then
		if Bus.paused then
			Bus.paused = false
		else
			sim:jump()
		end
	end
	sim:setPaused(Bus.paused)
	sim:setDuck(Bus.isHeld("duck"))
	sim:setBoost(Bus.isHeld("boost"))
	sim:setJumpHeld(Bus.isHeld("jump"))
	sim:setSlow(false)
	local turnLeft = Bus.isHeld("turnLeft")
	local turnRight = Bus.isHeld("turnRight")
	sim:setTurnHeld(if turnLeft and not turnRight then 1 elseif turnRight and not turnLeft then -1 else 0)
	local turn = Bus.consumeTurn()
	if turn ~= 0 then
		sim:queueTurn(turn)
	end
	local snap = sim:step(dt)
	render:draw(snap, Bus.view)
	Bus.presented:fire(snap)
end)
