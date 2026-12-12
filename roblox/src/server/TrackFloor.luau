-- Server-owned collision floor. The visible runway is CanCollide false in the
-- Rojo models, and a client-only CanCollide change does not hold the Humanoid.
-- These invisible tiles are anchored on the server, top flush with y = 0.

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local TrackFloor = {}

local STEP = 64
local THICK = 4
local AHEAD = 10
local BEHIND = 2
local SPAWN = Vector3.new(48, 6, 0)
local RESET_Y = -50

local tiles: { [string]: Part } = {}
local folder: Folder

local function key(ix: number, iz: number): string
	return tostring(ix) .. ":" .. tostring(iz)
end

local function tileAt(ix: number, iz: number)
	local id = key(ix, iz)
	if tiles[id] then
		return
	end
	local part = Instance.new("Part")
	part.Name = "ServerLane"
	part.Anchored = true
	part.CanCollide = true
	part.CanTouch = false
	part.CanQuery = true
	part.Transparency = 1
	part.CastShadow = false
	part.Material = Enum.Material.SmoothPlastic
	part.Color = Color3.fromRGB(8, 8, 12)
	part.TopSurface = Enum.SurfaceType.Smooth
	part.BottomSurface = Enum.SurfaceType.Smooth
	-- Square and larger than STEP so a turn onto Z does not open a gap.
	part.Size = Vector3.new(STEP + 16, THICK, STEP + 16)
	part.CFrame = CFrame.new((ix + 0.5) * STEP, -THICK * 0.5, (iz + 0.5) * STEP)
	part.Parent = folder
	tiles[id] = part
end

local function cover(x: number, z: number, fx: number, fz: number)
	local ix = math.floor(x / STEP)
	local iz = math.floor(z / STEP)
	for step = -BEHIND, AHEAD do
		local px = x + fx * step * STEP
		local pz = z + fz * step * STEP
		tileAt(math.floor(px / STEP), math.floor(pz / STEP))
	end
	-- Also the cell the root is actually in, in case the look vector is zero.
	tileAt(ix, iz)
end

local function cardinal(look: Vector3): (number, number)
	if math.abs(look.X) >= math.abs(look.Z) then
		return if look.X >= 0 then 1 else -1, 0
	end
	return 0, if look.Z >= 0 then 1 else -1
end

function TrackFloor.placeOnLane(root: BasePart)
	local look = root.CFrame.LookVector
	local flat = Vector3.new(look.X, 0, look.Z)
	if flat.Magnitude < 0.2 then
		flat = Vector3.new(1, 0, 0)
	else
		flat = flat.Unit
	end
	local fx, fz = cardinal(flat)
	cover(root.Position.X, root.Position.Z, fx, fz)
	root.AssemblyLinearVelocity = Vector3.zero
	root.AssemblyAngularVelocity = Vector3.zero
	local stand = Vector3.new(root.Position.X, SPAWN.Y, root.Position.Z)
	root.CFrame = CFrame.lookAt(stand, stand + flat)
end

function TrackFloor.start()
	folder = Instance.new("Folder")
	folder.Name = "ServerLane"
	folder.Parent = Workspace
	-- Opening straight, long enough that the first run does not end.
	for ix = -2, 24 do
		tileAt(ix, 0)
	end
	Workspace.FallenPartsDestroyHeight = -1000

	RunService.Heartbeat:Connect(function()
		for _, player in Players:GetPlayers() do
			local character = player.Character
			local root = character and character:FindFirstChild("HumanoidRootPart")
			if root and root:IsA("BasePart") then
				local look = root.CFrame.LookVector
				local fx, fz = cardinal(look)
				cover(root.Position.X, root.Position.Z, fx, fz)
				if root.Position.Y < RESET_Y then
					TrackFloor.placeOnLane(root)
				end
			end
		end
	end)
end

TrackFloor.SPAWN = SPAWN

return TrackFloor
