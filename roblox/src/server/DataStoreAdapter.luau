-- Roblox DataStore adapter. Every call is wrapped in pcall.
-- If the store is unavailable (Studio without API access, unpublished, outage),
-- scores and settings stay in memory for this server session and the game keeps running.

local DataStoreService = game:GetService("DataStoreService")

local STORE_NAME = "DinoRunner3D_v1"

export type Settings = {
	screenStep: number,
	fullscreen: boolean,
	sound: boolean,
}

export type Profile = {
	highScore: number,
	settings: Settings,
}

local function defaultSettings(): Settings
	return {
		screenStep = 3,
		fullscreen = false,
		sound = true,
	}
end

local function defaultProfile(): Profile
	return {
		highScore = 0,
		settings = defaultSettings(),
	}
end

local function sanitizeSettings(input: any): Settings
	local settings = defaultSettings()
	if typeof(input) ~= "table" then
		return settings
	end
	if typeof(input.screenStep) == "number" then
		settings.screenStep = math.clamp(math.floor(input.screenStep), 1, 5)
	end
	if typeof(input.fullscreen) == "boolean" then
		settings.fullscreen = input.fullscreen
	end
	if typeof(input.sound) == "boolean" then
		settings.sound = input.sound
	end
	return settings
end

local Adapter = {}
Adapter.__index = Adapter

function Adapter.new()
	local store = nil
	local ok, result = pcall(function()
		return DataStoreService:GetDataStore(STORE_NAME)
	end)
	if ok then
		store = result
	else
		warn("[DinoRunner3D] DataStore unavailable (" .. tostring(result) .. "). High scores and settings last for this session only.")
	end
	return setmetatable({
		_store = store,
		_session = {},
		_warned = false,
	}, Adapter)
end

function Adapter:_warnOnce(message: string)
	if self._warned then
		return
	end
	self._warned = true
	warn("[DinoRunner3D] " .. message)
end

function Adapter:_key(userId: number): string
	return "u" .. tostring(userId)
end

function Adapter:_read(userId: number): Profile
	local cached = self._session[userId]
	if cached then
		return cached
	end
	local profile = defaultProfile()
	profile.trusted = false
	if self._store then
		local ok, value = pcall(function()
			return self._store:GetAsync(self:_key(userId))
		end)
		if ok then
			profile.trusted = true
			if typeof(value) == "table" then
				if typeof(value.highScore) == "number" and value.highScore > 0 then
					profile.highScore = math.floor(value.highScore)
				end
				profile.settings = sanitizeSettings(value.settings)
			end
		else
			self:_warnOnce("Could not read saved data (" .. tostring(value) .. "). Using this session only.")
		end
	else
		profile.trusted = true
	end
	self._session[userId] = profile
	return profile
end

function Adapter:_write(userId: number, profile)
	if not self._store or not profile.trusted then
		return
	end
	local payload = {
		highScore = profile.highScore,
		settings = profile.settings,
	}
	local ok, err = pcall(function()
		self._store:UpdateAsync(self:_key(userId), function(old)
			local previous = if typeof(old) == "table" then old else {}
			local high = profile.highScore
			if typeof(previous.highScore) == "number" and previous.highScore > high then
				high = math.floor(previous.highScore)
			end
			return {
				highScore = high,
				settings = payload.settings,
			}
		end)
	end)
	if not ok then
		self:_warnOnce("Could not save data (" .. tostring(err) .. "). Progress stays in this session.")
	end
end

function Adapter:getProfile(player: Player): Profile
	local profile = self:_read(player.UserId)
	return {
		highScore = profile.highScore,
		settings = profile.settings,
	}
end

function Adapter:submitScore(player: Player, score: number): number
	if typeof(score) ~= "number" or score ~= score then
		return self:_read(player.UserId).highScore
	end
	score = math.clamp(math.floor(score), 0, 999999)
	local profile = self:_read(player.UserId)
	if score > profile.highScore then
		profile.highScore = score
		self:_write(player.UserId, profile)
	end
	return profile.highScore
end

function Adapter:saveSettings(player: Player, input: any)
	local profile = self:_read(player.UserId)
	profile.settings = sanitizeSettings(input)
	self:_write(player.UserId, profile)
end

return Adapter
