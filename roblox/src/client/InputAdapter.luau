-- Keyboard, mouse, gamepad, and touch-swipe input.
-- Touch buttons live in ConsoleGui and call the same Bus helpers.

local UserInputService = game:GetService("UserInputService")

local InputAdapter = {}

function InputAdapter.bind(bus)
	local ContextActionService = game:GetService("ContextActionService")

	UserInputService.InputBegan:Connect(function(input, processed)
		if input.UserInputType == Enum.UserInputType.Touch then
			return
		end
		if processed then
			return
		end
		if input.UserInputType == Enum.UserInputType.MouseButton1 then
			bus.setHeld("mouse", "jump", true)
			bus.queueJump()
		end
	end)

	UserInputService.InputEnded:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1 then
			bus.setHeld("mouse", "jump", false)
		end
	end)

	local function sink()
		return Enum.ContextActionResult.Sink
	end
	-- Keyboard and gamepad go through ContextActionService so a phone
	-- without a keyboard still has the same actions on the touch buttons.
	ContextActionService:BindAction("DinoJump", function(_, state)
		local down = state == Enum.UserInputState.Begin
		if state == Enum.UserInputState.End or state == Enum.UserInputState.Cancel then
			down = false
		elseif state ~= Enum.UserInputState.Begin then
			return sink()
		end
		bus.setHeld("context", "jump", down)
		if down then
			bus.queueJump()
		end
		return sink()
	end, false, Enum.KeyCode.Space, Enum.KeyCode.Up, Enum.KeyCode.W, Enum.KeyCode.ButtonA)
	ContextActionService:BindAction("DinoDuck", function(_, state)
		local down = state == Enum.UserInputState.Begin
		if state == Enum.UserInputState.End or state == Enum.UserInputState.Cancel then
			down = false
		elseif state ~= Enum.UserInputState.Begin then
			return sink()
		end
		bus.setHeld("context", "duck", down)
		return sink()
	end, false, Enum.KeyCode.S, Enum.KeyCode.Down, Enum.KeyCode.ButtonB)
	ContextActionService:BindAction("DinoBoost", function(_, state)
		local down = state == Enum.UserInputState.Begin
		if state == Enum.UserInputState.End or state == Enum.UserInputState.Cancel then
			down = false
		elseif state ~= Enum.UserInputState.Begin then
			return sink()
		end
		bus.setHeld("context", "boost", down)
		return sink()
	end, false, Enum.KeyCode.LeftShift, Enum.KeyCode.ButtonR2, Enum.KeyCode.ButtonX)
	ContextActionService:BindAction("DinoTurnLeft", function(_, state)
		local down = state == Enum.UserInputState.Begin
		if state == Enum.UserInputState.End or state == Enum.UserInputState.Cancel then
			down = false
		elseif state ~= Enum.UserInputState.Begin then
			return sink()
		end
		bus.setHeld("context", "turnLeft", down)
		if down then
			bus.queueTurn(1)
		end
		return sink()
	end, false, Enum.KeyCode.A, Enum.KeyCode.Left, Enum.KeyCode.DPadLeft)
	ContextActionService:BindAction("DinoTurnRight", function(_, state)
		local down = state == Enum.UserInputState.Begin
		if state == Enum.UserInputState.End or state == Enum.UserInputState.Cancel then
			down = false
		elseif state ~= Enum.UserInputState.Begin then
			return sink()
		end
		bus.setHeld("context", "turnRight", down)
		if down then
			bus.queueTurn(-1)
		end
		return sink()
	end, false, Enum.KeyCode.D, Enum.KeyCode.Right, Enum.KeyCode.DPadRight)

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
		local dx = input.Position.X - origin.X
		local dy = input.Position.Y - origin.Y
		if math.abs(dx) >= 46 and math.abs(dx) > math.abs(dy) * 1.15 then
			bus.queueTurn(if dx < 0 then 1 else -1)
		elseif dy > 56 then
			bus.setHeld("swipe", "duck", true)
			task.delay(0.28, function()
				bus.setHeld("swipe", "duck", false)
			end)
		elseif math.abs(dy) < 28 and math.abs(dx) < 28 then
			bus.queueJump()
		end
	end)
end

return InputAdapter
