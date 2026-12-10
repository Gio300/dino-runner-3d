-- Local sound effects. Mute follows Bus.prefs.sound.
-- Uses engine sounds shipped with the client so the place does not depend on uploaded audio.

local SoundService = game:GetService("SoundService")

local IDS = {
	jump = "rbxasset://sounds/action_jump.mp3",
	die = "rbxasset://sounds/button.wav",
	score = "rbxasset://sounds/electronicpingshort.wav",
	click = "rbxasset://sounds/switch.wav",
}

local AudioAdapter = {}
AudioAdapter.__index = AudioAdapter

function AudioAdapter.mount(bus)
	local folder = Instance.new("Folder")
	folder.Name = "DinoSounds"
	folder.Parent = SoundService

	local sounds = {}
	for name, id in IDS do
		local sound = Instance.new("Sound")
		sound.Name = name
		sound.SoundId = id
		sound.Volume = if name == "click" then 0.35 elseif name == "score" then 0.45 else 0.55
		sound.Parent = folder
		sounds[name] = sound
	end

	local self = setmetatable({
		bus = bus,
		sounds = sounds,
	}, AudioAdapter)
	return self
end

function AudioAdapter:play(name: string)
	if self.bus.prefs.sound == false then
		return
	end
	local sound = self.sounds[name]
	if not sound then
		return
	end
	sound.TimePosition = 0
	sound:Play()
end

return AudioAdapter
