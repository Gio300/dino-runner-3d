-- Mounts the handheld console into PlayerGui.
-- The layout module lives with the other client adapters; this script is the StarterGui hook.

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Bus = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Bus"))
local playerScripts = Players.LocalPlayer:WaitForChild("PlayerScripts")
local ConsoleGui = require(playerScripts:WaitForChild("ConsoleGui"))

ConsoleGui.mount(script.Parent, Bus)
