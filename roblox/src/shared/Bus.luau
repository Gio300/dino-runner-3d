-- Open wiring between the simulator, input, UI, audio, and save adapter.
-- Plain tables plus signals. No Roblox services.
--
-- Poll each frame:
--   Bus.prefs.screenStep   1..5
--   Bus.prefs.fullscreen   boolean
--   Bus.prefs.sound        boolean
--   Bus.view               { x, y, w, h } normalized, origin top-left, of the 3D hole
--   Bus.paused             boolean
--   Bus.isHeld("duck" | "boost" | "slow")
--   Bus.consumeJump()      edge, true once
--
-- Signals:
--   Bus.presented(snapshot)    fired by the driver after every sim step
--   Bus.settings(prefs)        prefs table changed
--   Bus.pauseChanged(paused)
--   Bus.command(cmd)           { kind = "pause" | "restart" | "cue", name? }

local Signal = require(script.Parent.Signal)

local Bus = {
	prefs = {
		screenStep = 3,
		fullscreen = false,
		sound = true,
	},
	view = {
		x = 0,
		y = 0,
		w = 1,
		h = 1,
	},
	paused = false,
	jumpQueued = false,
	turnQueued = 0,
	suppressJump = false,
	holds = {},
	presented = Signal.new(),
	settings = Signal.new(),
	pauseChanged = Signal.new(),
	command = Signal.new(),
}

function Bus.setPref(key: string, value: any)
	Bus.prefs[key] = value
	Bus.settings:fire(Bus.prefs)
end

function Bus.setHeld(source: string, control: string, down: boolean)
	local bag = Bus.holds[source]
	if not bag then
		bag = {}
		Bus.holds[source] = bag
	end
	bag[control] = if down then true else nil
end

function Bus.isHeld(control: string): boolean
	for _, bag in Bus.holds do
		if bag[control] then
			return true
		end
	end
	return false
end

function Bus.queueJump()
	Bus.jumpQueued = true
end

function Bus.consumeJump(): boolean
	local queued = Bus.jumpQueued
	Bus.jumpQueued = false
	return queued
end

function Bus.queueTurn(dir: number)
	if dir == 0 then
		return
	end
	Bus.turnQueued = if dir > 0 then 1 else -1
end

function Bus.consumeTurn(): number
	local dir = Bus.turnQueued
	Bus.turnQueued = 0
	return dir
end

return Bus
