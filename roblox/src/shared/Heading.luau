-- Grid heading. No Roblox services.
-- Facing 0 runs toward world +X. Each step up is a left turn (+Z, -X, -Z).

local Heading = {}

function Heading.wrap(facing: number): number
	return ((facing % 4) + 4) % 4
end

function Heading.forward(facing: number): (number, number)
	local index = Heading.wrap(facing)
	if index == 0 then
		return 1, 0
	elseif index == 1 then
		return 0, 1
	elseif index == 2 then
		return -1, 0
	end
	return 0, -1
end

function Heading.left(facing: number): (number, number)
	local fx, fz = Heading.forward(facing)
	return -fz, fx
end

function Heading.yaw(facing: number): number
	return Heading.wrap(facing) * (math.pi / 2)
end

return Heading
