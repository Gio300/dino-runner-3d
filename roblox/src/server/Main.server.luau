-- Server entry. The race itself runs on each client.
-- This script only prepares the place and stores the high score plus UI prefs.

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local DataStoreAdapter = require(script.Parent.DataStoreAdapter)
local PlaceSetup = require(script.Parent.PlaceSetup)

PlaceSetup.start()

local remotes = ReplicatedStorage:WaitForChild("Remotes")
local getProfile = remotes:WaitForChild("GetProfile") :: RemoteFunction
local submitScore = remotes:WaitForChild("SubmitScore") :: RemoteFunction
local saveSettings = remotes:WaitForChild("SaveSettings") :: RemoteEvent

local store = DataStoreAdapter.new()

getProfile.OnServerInvoke = function(player)
	return store:getProfile(player)
end

submitScore.OnServerInvoke = function(player, score)
	return store:submitScore(player, score)
end

saveSettings.OnServerEvent:Connect(function(player, settings)
	store:saveSettings(player, settings)
end)
