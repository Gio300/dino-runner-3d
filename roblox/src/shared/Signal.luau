-- Tiny event bus. No Roblox services.
-- Port: a list of listener functions with connect/fire.
--   signal:connect(fn) -> disconnect
--   signal:fire(...)

local Signal = {}
Signal.__index = Signal

function Signal.new()
	return setmetatable({
		_listeners = {},
	}, Signal)
end

function Signal:connect(fn)
	local listeners = self._listeners
	table.insert(listeners, fn)
	local alive = true
	return function()
		if not alive then
			return
		end
		alive = false
		local index = table.find(listeners, fn)
		if index then
			table.remove(listeners, index)
		end
	end
end

function Signal:fire(...)
	local snapshot = table.clone(self._listeners)
	for _, fn in snapshot do
		local ok, err = pcall(fn, ...)
		if not ok then
			warn("[DinoRunner3D] " .. tostring(err))
		end
	end
end

return Signal
