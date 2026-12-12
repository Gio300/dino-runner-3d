-- 3D grid runner. Same numbers as js/config.js, scaled into studs.
-- No Roblox services. x/z are the ground plane, y is up.

local Signal = require(script.Parent.Signal)
local Heading = require(script.Parent.Heading)
local Sprites = require(script.Parent.Sprites)

local Sim = {}
Sim.__index = Sim

local function smooth(u: number): number
	local x = math.clamp(u, 0, 1)
	return x * x * (3 - 2 * x)
end

local function overlaps(a, b): boolean
	return a.minX < b.maxX and a.maxX > b.minX
		and a.minY < b.maxY and a.maxY > b.minY
		and a.minZ < b.maxZ and a.maxZ > b.minZ
end

function Sim.new(config)
	local self = setmetatable({}, Sim)
	self.config = config
	self.scale = config.scale or 1
	self.presented = Signal.new()
	self.cued = Signal.new()
	self.gameOver = Signal.new()
	self.phaseChanged = Signal.new()
	self._metrics = {}
	self.highScore = 0
	self._seed = config.seed or 1
	self.turnHeld = 0
	self._turnQueue = 0
	self:_reset(false)
	return self
end

function Sim:_s(n: number): number
	return n * self.scale
end

function Sim:_metricsFor(name: string)
	local cached = self._metrics[name]
	if cached then
		return cached
	end
	local cols, rows = Sprites.size(name)
	local stride = self.config.voxel.stride
	local metrics = {
		width = cols * stride,
		height = rows * stride,
	}
	self._metrics[name] = metrics
	return metrics
end

function Sim:_rand(): number
	self._seed = (self._seed * 1103515245 + 12345) % 2147483648
	return self._seed / 2147483648
end

function Sim:_reset(running: boolean)
	local high = self.highScore or 0
	local web = self.config.web
	self.phase = if running then "running" else "ready"
	self.x = 0
	self.y = 0
	self.z = 0
	self.vy = 0
	self.vx = 0
	self.vz = 0
	self.facing = 0
	self.heading = 0
	self.visualYaw = 0
	self.turnFrom = 0
	self.turnTo = 0
	self.turnAge = web.turn.dur
	self.turnPending = 0
	self._turnQueue = 0
	self.distance = 0
	self.score = 0
	self.highScore = high
	self.grounded = true
	self.coyote = web.physics.coyote
	self.deadTime = 0
	self.runTime = 0
	self.legClock = 0
	self.jumpBuffer = 0
	self.hopCut = false
	self.jumpHeld = false
	self.flash = 0
	self.shake = 0
	self.ducking = false
	self.boosting = false
	self.paused = false
	self.health = web.health.max
	self.invuln = 0
	self.regenWait = 0
	self.regenAcc = 0
	self.stamina = web.stamina.max
	self.doubleUsed = false
	self.flip = 0
	self.power = 0
	self.wasGrounded = true
	self.obstacles = {}
	self.nextId = 1
	self._milestone = 0
	self.cue = nil
	self.intro = web.physics.intro
end

function Sim:setHighScore(score: number)
	if typeof(score) == "number" and score > self.highScore then
		self.highScore = math.floor(score)
	end
end

function Sim:setPaused(paused: boolean)
	self.paused = paused
end

function Sim:setDuck(down: boolean)
	self.ducking = down
end

function Sim:setJumpHeld(down: boolean)
	self.jumpHeld = down
end

function Sim:setBoost(down: boolean)
	self.boosting = down
end

function Sim:setSlow(_down: boolean)
end

function Sim:setTurnHeld(dir: number)
	self.turnHeld = if dir > 0 then 1 elseif dir < 0 then -1 else 0
end

function Sim:queueTurn(dir: number)
	if dir == 0 then
		return
	end
	self._turnQueue = if dir > 0 then 1 else -1
end

function Sim:pushNative(dt: number, sample)
	self.nativeAction = nil
	self._nativeDelta = 0
	if sample and self.phase == "running" then
		local dx = sample.x - self.x
		local dz = sample.z - self.z
		self._nativeDelta = math.sqrt(dx * dx + dz * dz)
	end
	if sample then
		self.x = sample.x
		self.y = sample.y
		self.z = sample.z
		self.grounded = sample.grounded
		self._nativeSpeed = sample.speed
	end
	self._native = true
	local snap = self:step(dt)
	self._native = false
	return snap
end

function Sim:fallOff()
	if self.phase ~= "running" then
		return
	end
	self.health = 0
	self:_die()
end

function Sim:notifyHit()
	self:_hurt()
	if self.cue == "hurt" then
		self.cued:fire("hurt")
		self.cue = nil
	end
end

function Sim:jump()
	if self.paused then
		return
	end
	if self.phase == "dead" then
		if self.deadTime >= self.config.restartDelay then
			self:_reset(true)
			self.phaseChanged:fire("running")
		end
		return
	end
	if self.phase == "ready" then
		self.phase = "running"
		self.phaseChanged:fire("running")
	end
	if self.phase == "running" then
		self.jumpBuffer = self.config.web.physics.jumpBuffer
	end
end

function Sim:restartToReady()
	self:_reset(false)
	self.phaseChanged:fire("ready")
end

function Sim:_beginTurn(dir: number)
	local d = if dir > 0 then 1 else -1
	self.turnFrom = self.visualYaw
	self.facing = Heading.wrap(self.facing + d)
	self.turnTo = self.turnFrom + d * (math.pi / 2)
	self.heading = Heading.yaw(self.facing)
	self.turnAge = 0
	self.turnPending = 0
end

function Sim:_updateTurn(dt: number, web)
	local queued = self._turnQueue
	self._turnQueue = 0
	if queued ~= 0 then
		if self.turnAge < web.turn.dur then
			self.turnPending = queued
		else
			self:_beginTurn(queued)
		end
	end
	if self.turnAge < web.turn.dur then
		self.turnAge += dt
		local u = smooth(self.turnAge / web.turn.dur)
		self.visualYaw = self.turnFrom + (self.turnTo - self.turnFrom) * u
		if self.turnAge >= web.turn.dur then
			self.visualYaw = self.heading
			local nextDir = if self.turnPending ~= 0 then self.turnPending else self.turnHeld
			self.turnPending = 0
			if nextDir ~= 0 then
				self:_beginTurn(nextDir)
			end
		end
	else
		self.visualYaw = self.heading
	end
end

function Sim:_speed(web): number
	local base = self:_s(web.physics.baseSpeed)
	local maxSpeed = self:_s(web.physics.maxSpeed)
	local boost = self:_s(web.physics.boostSpeed)
	if self.intro > 0 then
		local t = 1 - math.max(self.intro, 0) / web.physics.intro
		local speed = base * math.max(0.15, t)
		if self.boosting then
			return math.max(speed, base * 1.15)
		end
		return speed
	end
	if self.boosting then
		return boost
	end
	local ramp = math.clamp(self.distance / self:_s(420), 0, 1)
	return base + (maxSpeed - base) * ramp
end

function Sim:_frame(): string
	if self.phase == "dead" then
		return "stand"
	end
	local ducking = self.ducking and self.phase == "running"
	local step = math.floor(self.legClock) % 2
	if ducking then
		return if step == 0 then "duck1" else "duck2"
	end
	if not self.grounded then
		return "stand"
	end
	if self.phase ~= "running" then
		return "stand"
	end
	return if step == 0 then "run1" else "run2"
end

function Sim:_dinoBox(speedYaw: number)
	local name = if self.ducking then "duck1" else "stand"
	local metrics = self:_metricsFor(name)
	local hx = metrics.width * 0.22
	local hy = metrics.height * (if self.ducking then 0.42 else 0.86)
	local hz = self.config.voxel.depth * 0.55
	local fx, fz = math.cos(speedYaw), math.sin(speedYaw)
	local lx, lz = -fz, fx
	local cx = self.x + fx * metrics.width * 0.45
	local cz = self.z + fz * metrics.width * 0.45
	local reach = math.abs(fx) * hx + math.abs(lx) * hz
	local reachZ = math.abs(fz) * hx + math.abs(lz) * hz
	return {
		minX = cx - reach,
		maxX = cx + reach,
		minY = self.y,
		maxY = self.y + hy,
		minZ = cz - reachZ,
		maxZ = cz + reachZ,
	}
end

function Sim:_obstacleBox(obstacle)
	local margin = if obstacle.family == "cactus" then self:_s(self.config.web.cactusMargin) else self:_s(0.12)
	local hx = obstacle.width * (if obstacle.family == "cactus" then 0.28 else 0.42) + margin
	local hz = self.config.voxel.depth * 0.55 + margin
	return {
		minX = obstacle.x - hx,
		maxX = obstacle.x + hx,
		minY = obstacle.y,
		maxY = obstacle.y + obstacle.height * (if obstacle.family == "bird" then 0.55 else 0.92),
		minZ = obstacle.z - hz,
		maxZ = obstacle.z + hz,
	}
end

function Sim:_spawn(kind: string, ahead: number, lateral: number, altitude: number)
	local fx, fz = Heading.forward(self.facing)
	local lx, lz = Heading.left(self.facing)
	local sprite = if kind == "wide" then "cactusLarge0" elseif kind == "bird" then "bird1" else "cactusSmall0"
	local metrics = self:_metricsFor(sprite)
	local obstacle = {
		id = self.nextId,
		sprite = sprite,
		x = self.x + fx * ahead + lx * lateral,
		z = self.z + fz * ahead + lz * lateral,
		y = altitude,
		width = metrics.width,
		height = metrics.height,
		family = if kind == "bird" then "bird" else "cactus",
		yaw = self.heading,
	}
	self.nextId += 1
	table.insert(self.obstacles, obstacle)
end

function Sim:_fillSpawns(speed: number)
	local lead = self:_s(56)
	local fx, fz = Heading.forward(self.facing)
	local nearest = lead
	for _, obstacle in self.obstacles do
		local fwd = (obstacle.x - self.x) * fx + (obstacle.z - self.z) * fz
		if fwd > 0 and fwd < nearest then
			nearest = fwd
		end
	end
	local cursor = self:_s(16)
	local made = 0
	while cursor < lead and made < 2 do
		if nearest < cursor + self:_s(10) then
			cursor = math.max(cursor, nearest + self:_s(8))
			nearest = lead
		else
			local roll = self:_rand()
			local kind = "cactus"
			local altitude = 0
			if self.distance > self:_s(40) and roll > 0.82 then
				kind = "bird"
				-- Web pterodactyl heights. The low one overlaps a standing
				-- dino and clears a duck. The high one clears a standing dino
				-- and only connects while jumping.
				altitude = self:_s(if roll > 0.92 then 3.15 else 1.55)
			elseif roll > 0.55 then
				kind = "wide"
			end
			local lateral = (self:_rand() - 0.5) * self:_s(4.2)
			if self:_rand() > 0.65 then
				lateral = (if self:_rand() < 0.5 then -1 else 1) * self:_s(2.4 + self:_rand() * 1.6)
			end
			self:_spawn(kind, cursor, lateral, altitude)
			cursor += self:_s(12 + self:_rand() * 8)
			made += 1
		end
	end
	local _ = speed
end

function Sim:_hurt()
	local web = self.config.web
	if self.invuln > 0 or self.phase ~= "running" then
		return
	end
	self.health -= 1
	self.invuln = web.health.invuln
	self.regenWait = 0
	self.regenAcc = 0
	self.shake = 0.45
	self.cue = "hurt"
	if self.health <= 0 then
		self:_die()
	end
end

function Sim:_die()
	if self.phase == "dead" then
		return
	end
	self.phase = "dead"
	self.vy = 0
	self.vx = 0
	self.vz = 0
	self.deadTime = 0
	self.shake = 0.8
	self.cue = "die"
	self.phaseChanged:fire("dead")
	self.cued:fire("die")
	self.gameOver:fire(self.score, self.highScore)
end

function Sim:_snapshot(speed: number)
	local views = {}
	for _, obstacle in self.obstacles do
		table.insert(views, {
			id = obstacle.id,
			sprite = obstacle.sprite,
			x = obstacle.x,
			y = obstacle.y,
			z = obstacle.z,
			yaw = obstacle.yaw,
		})
	end
	local fx, fz = Heading.forward(self.facing)
	return {
		phase = self.phase,
		paused = self.paused,
		x = self.x,
		y = self.y,
		z = self.z,
		vx = self.vx,
		vz = self.vz,
		facing = self.facing,
		heading = self.heading,
		visualYaw = self.visualYaw,
		forwardX = fx,
		forwardZ = fz,
		speed = speed,
		distance = self.distance,
		score = self.score,
		highScore = self.highScore,
		ducking = self.ducking and self.phase == "running",
		grounded = self.grounded,
		boosting = self.boosting,
		slowing = false,
		frame = self:_frame(),
		bob = 0,
		tilt = 0,
		shake = self.shake,
		flash = self.flash,
		flip = self.flip,
		health = self.health,
		healthMax = self.config.web.health.max,
		stamina = self.stamina,
		staminaMax = self.config.web.stamina.max,
		power = self.power,
		blink = self.invuln > 0 and math.floor(self.invuln * 14) % 2 == 0,
		turning = self.turnAge < self.config.web.turn.dur,
		obstacles = views,
		cue = self.cue,
	}
end

function Sim:_stepNative(dt: number, web, speed: number)
	if self.jumpBuffer > 0 then
		self.jumpBuffer -= dt
	else
		self.jumpBuffer = 0
	end
	local wantJump = self.jumpBuffer > 0
	local grounded = self.grounded
	if wantJump and grounded and self.stamina >= web.stamina.min then
		local power = self.stamina >= web.stamina.max - 0.001
		self.stamina = math.max(0, self.stamina - web.stamina.jumpCost)
		self.doubleUsed = false
		self.power = if power then 0.42 else 0
		self.jumpBuffer = 0
		self.nativeAction = if power then "power" else "jump"
		self.cue = "jump"
		self.cued:fire("jump")
	elseif wantJump and not grounded and not self.doubleUsed and self.stamina >= web.stamina.min then
		self.stamina = math.max(0, self.stamina - web.stamina.doubleCost)
		self.doubleUsed = true
		self.flip = 0.0001
		self.jumpBuffer = 0
		self.nativeAction = "double"
		self.cue = "jump"
		self.cued:fire("jump")
	end

	if grounded then
		self.coyote = web.physics.coyote
		self.doubleUsed = false
		self.stamina = math.min(web.stamina.max, self.stamina + web.stamina.regen * dt)
		self.regenWait += dt
		if self.health < web.health.max and self.regenWait >= web.health.regenDelay then
			self.regenAcc += dt
			if self.regenAcc >= web.health.regenEvery then
				self.health += 1
				self.regenAcc = 0
			end
		end
	end
	self.wasGrounded = grounded

	if self.invuln > 0 then
		self.invuln = math.max(0, self.invuln - dt)
	end
	if self.power > 0 then
		self.power = math.max(0, self.power - dt)
	end
	if self.flip > 0 then
		self.flip += dt / web.flip.dur
		if self.flip >= 1 then
			self.flip = 0
		end
	end

	local delta = self._nativeDelta or 0
	if delta > 80 then
		delta = 0
	end
	self.distance += delta
	self.runTime += dt
	self.legClock += dt * (8 + speed / self.scale * 0.35)
	local fx, fz = Heading.forward(self.facing)
	self.vx = fx * speed
	self.vz = fz * speed

	local score = math.floor(self.distance * web.physics.scoreRate / self.scale)
	if score ~= self.score then
		if math.floor(score / 100) > self._milestone then
			self._milestone = math.floor(score / 100)
			if self._milestone > 0 then
				self.cue = "score"
				self.cued:fire("score")
				self.flash = 1
			end
		end
		self.score = score
		if score > self.highScore then
			self.highScore = score
		end
	end

	self:_fillSpawns(speed)
	local keep = {}
	for _, obstacle in self.obstacles do
		local fwd = (obstacle.x - self.x) * fx + (obstacle.z - self.z) * fz
		local dx = obstacle.x - self.x
		local dz = obstacle.z - self.z
		if fwd > self:_s(-30) and dx * dx + dz * dz < self:_s(120) * self:_s(120) then
			table.insert(keep, obstacle)
		end
	end
	self.obstacles = keep
	self.flash = math.max(0, self.flash - dt * 2.4)
	self.shake = math.max(0, self.shake - dt * 1.6)
	if self.y < -30 then
		self:_die()
	end
	return self:_snapshot(speed)
end

function Sim:step(dt: number)
	self.cue = nil
	dt = math.clamp(dt, 0, 0.05)
	if self.paused or self.phase == "ready" then
		return self:_snapshot(0)
	end
	if self.phase == "dead" then
		self.deadTime += dt
		self.shake = math.max(0, self.shake - dt * 1.4)
		return self:_snapshot(0)
	end

	local web = self.config.web
	if self.intro > 0 then
		self.intro -= dt
	end
	local speed = if self._native then (self._nativeSpeed or self:_speed(web)) else self:_speed(web)
	self:_updateTurn(dt, web)
	if self._native then
		return self:_stepNative(dt, web, speed)
	end

	if self.jumpBuffer > 0 then
		self.jumpBuffer -= dt
	else
		self.jumpBuffer = 0
	end

	local wantJump = self.jumpBuffer > 0
	local grounded = self.grounded or self.coyote > 0
	if wantJump and grounded and self.stamina >= web.stamina.min then
		local power = self.stamina >= web.stamina.max - 0.001
		self.stamina = math.max(0, self.stamina - web.stamina.jumpCost)
		self.doubleUsed = false
		self.power = if power then 0.42 else 0
		self.vy = self:_s(web.physics.jumpV * (if power then web.stamina.powerMul else 1))
		self.y += self:_s(0.01)
		self.grounded = false
		self.coyote = 0
		self.jumpBuffer = 0
		self.hopCut = false
		self.cue = "jump"
		self.cued:fire("jump")
	elseif wantJump and not self.grounded and self.coyote <= 0 and not self.doubleUsed and self.stamina >= web.stamina.min then
		self.stamina = math.max(0, self.stamina - web.stamina.doubleCost)
		self.doubleUsed = true
		self.flip = 0.0001
		self.vy = math.max(self.vy, 0) * 0.35 + self:_s(web.physics.jumpV * 0.92)
		self.jumpBuffer = 0
		self.hopCut = true
		self.cue = "jump"
		self.cued:fire("jump")
	end

	local gravity = self:_s(web.physics.gravity)
	if not self.grounded and self.ducking then
		gravity *= web.physics.fastFall
	end
	self.vy -= gravity * dt
	self.y += self.vy * dt
	local landed = false
	if self.y <= 0 then
		if not self.wasGrounded then
			landed = true
		end
		self.y = 0
		self.vy = 0
		self.grounded = true
	else
		self.grounded = false
	end
	if landed then
		self.cue = self.cue or "land"
	end
	if not self.jumpHeld and self.vy > 0 and not self.hopCut and not self.boosting and not self.grounded then
		self.vy *= web.physics.shortHop
		self.hopCut = true
	end

	if self.grounded then
		self.coyote = web.physics.coyote
		self.doubleUsed = false
		self.stamina = math.min(web.stamina.max, self.stamina + web.stamina.regen * dt)
		self.regenWait += dt
		if self.health < web.health.max and self.regenWait >= web.health.regenDelay then
			self.regenAcc += dt
			if self.regenAcc >= web.health.regenEvery then
				self.health += 1
				self.regenAcc = 0
			end
		end
	else
		self.coyote -= dt
	end
	self.wasGrounded = self.grounded

	if self.invuln > 0 then
		self.invuln = math.max(0, self.invuln - dt)
	end
	if self.power > 0 then
		self.power = math.max(0, self.power - dt)
	end
	if self.flip > 0 then
		self.flip += dt / web.flip.dur
		if self.flip >= 1 then
			self.flip = 0
		end
	end

	local fx, fz = Heading.forward(self.facing)
	self.vx = fx * speed
	self.vz = fz * speed
	self.x += self.vx * dt
	self.z += self.vz * dt
	self.distance += speed * dt
	self.runTime += dt
	self.legClock += dt * (8 + speed / self.scale * 0.35)

	local score = math.floor(self.distance * web.physics.scoreRate / self.scale)
	if score ~= self.score then
		if math.floor(score / 100) > self._milestone then
			self._milestone = math.floor(score / 100)
			if self._milestone > 0 then
				self.cue = "score"
				self.cued:fire("score")
				self.flash = 1
			end
		end
		self.score = score
		if score > self.highScore then
			self.highScore = score
		end
	end

	self:_fillSpawns(speed)
	local box = self:_dinoBox(self.heading)
	for _, obstacle in self.obstacles do
		local hit = self:_obstacleBox(obstacle)
		if overlaps(box, hit) then
			self:_hurt()
			if self.phase == "dead" then
				break
			end
		end
	end

	local keep = {}
	for _, obstacle in self.obstacles do
		local fwd = (obstacle.x - self.x) * fx + (obstacle.z - self.z) * fz
		local dx = obstacle.x - self.x
		local dz = obstacle.z - self.z
		if fwd > self:_s(-20) and dx * dx + dz * dz < self:_s(80) * self:_s(80) then
			table.insert(keep, obstacle)
		end
	end
	self.obstacles = keep

	self.flash = math.max(0, self.flash - dt * 2.4)
	self.shake = math.max(0, self.shake - dt * 1.6)
	if self.y < self:_s(-2) then
		self.y = 0
		self.vy = 0
		self.grounded = true
	end

	if self.cue == "hurt" then
		self.cued:fire("hurt")
	elseif self.cue == "land" then
		self.cued:fire("land")
	end
	return self:_snapshot(speed)
end

return Sim
