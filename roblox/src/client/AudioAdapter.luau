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

	-- PLACEHOLDER music. Drop in a royalty-free chiptune from the Creator Store
	-- (search "8-bit" or "chiptune loop") and set SoundId. Do not use a
	-- copyrighted track. Volume stays under the sound effects.
	local music = Instance.new("Sound")
	music.Name = "RunMusic"
	music.SoundId = ""
	music.Looped = true
	music.Volume = 0.22
	music:SetAttribute("Placeholder", true)
	music:SetAttribute("Note", "Set SoundId to a royalty-free chiptune before publishing.")
	music.Parent = folder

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
		music = music,
	}, AudioAdapter)
	bus.presented:connect(function(snap)
		local want = snap.phase == "running" and bus.prefs.sound ~= false and music.SoundId ~= ""
		if want and not music.IsPlaying then
			music:Play()
		elseif not want and music.IsPlaying then
			music:Stop()
		end
		music.PlaybackSpeed = if snap.boosting then 1.06 else 1
	end)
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
