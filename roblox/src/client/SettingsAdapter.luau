-- Loads and saves the high score and the handheld UI prefs through server remotes.
-- Failures are swallowed: the run still works with defaults, and a session-only
-- high score comes back when the server falls back to memory.

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local SettingsAdapter = {}
SettingsAdapter.__index = SettingsAdapter

function SettingsAdapter.mount(bus)
	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	local self = setmetatable({
		bus = bus,
		remotes = remotes,
		suppress = false,
		dirty = false,
		token = 0,
	}, SettingsAdapter)

	bus.settings:connect(function()
		if self.suppress then
			return
		end
		self.dirty = true
		self.token += 1
		local token = self.token
		task.delay(0.45, function()
			if token ~= self.token then
				return
			end
			self:_save()
		end)
	end)

	return self
end

function SettingsAdapter:load()
	for _ = 1, 5 do
		local ok, profile = pcall(function()
			return self.remotes.GetProfile:InvokeServer()
		end)
		if ok and typeof(profile) == "table" then
			return profile
		end
		task.wait(0.35)
	end
	return nil
end

function SettingsAdapter:applyLoaded(profile)
	if self.dirty or typeof(profile) ~= "table" then
		return
	end
	self.suppress = true
	if typeof(profile.settings) == "table" then
		local settings = profile.settings
		if typeof(settings.screenStep) == "number" then
			self.bus.prefs.screenStep = math.clamp(math.floor(settings.screenStep), 1, 5)
		end
		if typeof(settings.fullscreen) == "boolean" then
			self.bus.prefs.fullscreen = settings.fullscreen
		end
		if typeof(settings.sound) == "boolean" then
			self.bus.prefs.sound = settings.sound
		end
	end
	self.bus.settings:fire(self.bus.prefs)
	self.suppress = false
end

function SettingsAdapter:submitScore(score: number): number?
	local ok, official = pcall(function()
		return self.remotes.SubmitScore:InvokeServer(score)
	end)
	if ok and typeof(official) == "number" then
		return official
	end
	return nil
end

function SettingsAdapter:_save()
	local prefs = self.bus.prefs
	pcall(function()
		self.remotes.SaveSettings:FireServer({
			screenStep = prefs.screenStep,
			fullscreen = prefs.fullscreen,
			sound = prefs.sound,
		})
	end)
end

return SettingsAdapter
