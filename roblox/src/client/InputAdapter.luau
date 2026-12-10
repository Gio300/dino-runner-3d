-- Keyboard, mouse, gamepad, and touch-swipe input.
-- Touch buttons live in ConsoleGui and call the same Bus helpers.

local UserInputService = game:GetService("UserInputService")

local InputAdapter = {}

local JUMP = {
	[Enum.KeyCode.Space] = true,
	[Enum.KeyCode.Up] = true,
	[Enum.KeyCode.W] = true,
	[Enum.KeyCode.ButtonA] = true,
}

local DUCK = {
	[Enum.KeyCode.Down] = true,
	[Enum.KeyCode.S] = true,
	[Enum.KeyCode.ButtonB] = true,
	[Enum.KeyCode.DPadDown] = true,
}

local BOOST = {
	[Enum.KeyCode.Right] = true,
	[Enum.KeyCode.D] = true,
	[Enum.KeyCode.LeftShift] = true,
	[Enum.KeyCode.ButtonR2] = true,
	[Enum.KeyCode.ButtonX] = true,
	[Enum.KeyCode.DPadRight] = true,
}

local SLOW = {
	[Enum.KeyCode.Left] = true,
	[Enum.KeyCode.A] = true,
	[Enum.KeyCode.ButtonL2] = true,
	[Enum.KeyCode.DPadLeft] = true,
}

function InputAdapter.bind(bus)
	local duckKeys = {}
	local boostKeys = {}
	local slowKeys = {}

	local function sync(map, control)
		bus.setHeld("keys", control, next(map) ~= nil)
	end

	local function press(map, control, key)
		map[key] = true
		sync(map, control)
	end

	local function release(map, control, key)
		if map[key] == nil then
			return
		end
		map[key] = nil
		sync(map, control)
	end

	UserInputService.InputBegan:Connect(function(input, processed)
		if input.UserInputType == Enum.UserInputType.Touch then
			return
		end
		if processed then
			return
		end
		local key = input.KeyCode
		if JUMP[key] or input.UserInputType == Enum.UserInputType.MouseButton1 then
			bus.queueJump()
		elseif DUCK[key] then
			press(duckKeys, "duck", key)
		elseif BOOST[key] then
			press(boostKeys, "boost", key)
		elseif SLOW[key] then
			press(slowKeys, "slow", key)
		end
	end)

	UserInputService.InputEnded:Connect(function(input)
		local key = input.KeyCode
		release(duckKeys, "duck", key)
		release(boostKeys, "boost", key)
		release(slowKeys, "slow", key)
	end)

	-- Tap the 3D view to jump. Swipe down to duck. Buttons set bus.suppressJump.
	local touchOrigin: Vector2? = nil
	local touchBlocked = false
	UserInputService.InputBegan:Connect(function(input, processed)
		if input.UserInputType ~= Enum.UserInputType.Touch then
			return
		end
		touchOrigin = Vector2.new(input.Position.X, input.Position.Y)
		touchBlocked = processed or bus.suppressJump
	end)

	UserInputService.InputEnded:Connect(function(input)
		if input.UserInputType ~= Enum.UserInputType.Touch or not touchOrigin then
			return
		end
		local origin = touchOrigin
		touchOrigin = nil
		if touchBlocked or bus.suppressJump then
			return
		end
		local dy = input.Position.Y - origin.Y
		if dy > 56 then
			bus.setHeld("swipe", "duck", true)
			task.delay(0.32, function()
				bus.setHeld("swipe", "duck", false)
			end)
		elseif math.abs(dy) < 28 and math.abs(input.Position.X - origin.X) < 28 then
			bus.queueJump()
		end
	end)
end

return InputAdapter
