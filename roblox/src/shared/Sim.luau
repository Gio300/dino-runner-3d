-- Pure runner simulation: speed curve, jump, duck, scoring, spawns, collision.
-- No Roblox services. Positions are plain numbers (x along the run, y up).
--
-- snapshot = sim:step(dt) also fires:
--   sim.presented(snapshot)
--   sim.cued(name)          "jump" | "score" | "die"  (only on the frame it happens)
--   sim.gameOver(score, highScore)
--   sim.phaseChanged(phase) "ready" | "running" | "dead"

local Signal = require(script.Parent.Signal)
local Sprites = require(script.Parent.Sprites)

export type ObstacleView = {
	id: number,
	sprite: string,
	x: number,
	y: number,
}

export type Snapshot = {
	phase: string,
	paused: boolean,
	x: number,
	y: number,
	speed: number,
	distance: number,
	score: number,
	highScore: number,
	ducking: boolean,
	grounded: boolean,
	boosting: boolean,
	slowing: boolean,
	frame: string,
	bob: number,
	tilt: number,
	shake: number,
	flash: number,
	obstacles: { ObstacleView },
	cue: string?,
}

type Hit = { x0: number, y0: number, x1: number, y1: number }

type Obstacle = {
	id: number,
	baseSprite: string,
	flapSprite: string?,
	frame: number,
	anim: number,
	x: number,
	y: number,
	width: number,
	height: number,
	hit: Hit,
	family: string,
}

type Metrics = { width: number, height: number }

local Sim = {}
Sim.__index = Sim

local function overlaps(a: Hit, b: Hit): boolean
	return a.x0 < b.x1 and a.x1 > b.x0 and a.y0 < b.y1 and a.y1 > b.y0
end

function Sim.new(config)
	local self = setmetatable({}, Sim)
	self.config = config
	self.presented = Signal.new()
	self.cued = Signal.new()
	self.gameOver = Signal.new()
	self.phaseChanged = Signal.new()
	self._metrics = {}
	self.highScore = 0
	self._seed = config.seed
	self:_reset(false)
	return self
end

function Sim:_metricsFor(name: string): Metrics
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
	self.phase = if running then "running" else "ready"
	self.x = 0
	self.y = 0
	self.vy = 0
	self.distance = 0
	self.score = 0
	self.highScore = high
	self.grounded = true
	self.deadTime = 0
	self.runTime = 0
	self.idleTime = 0
	self.legClock = 0
	self.jumpBuffer = 0
	self.flash = 0
	self.tilt = 0
	self.shake = 0
	self.ducking = false
	self.boosting = false
	self.slowing = false
	self.paused = false
	self.obstacles = {} :: { Obstacle }
	self.nextId = 1
	self.nextSpawnX = self.config.firstObstacleDistance
	self._milestone = 0
	self.cue = nil
end

function Sim:setHighScore(score: number)
	if typeof(score) ~= "number" then
		return
	end
	if score > self.highScore then
		self.highScore = math.floor(score)
	end
end

function Sim:setPaused(paused: boolean)
	self.paused = paused
end

function Sim:setDuck(down: boolean)
	self.ducking = down
end

function Sim:setBoost(down: boolean)
	self.boosting = down
end

function Sim:setSlow(down: boolean)
	self.slowing = down
end

function Sim:jump()
	if self.paused then
		return
	end
	if self.phase == "dead" then
		if self.deadTime >= self.config.restartDelay then
			self:_reset(true)
			self.phaseChanged:fire("running")
			self.jumpBuffer = self.config.jumpBuffer
		end
		return
	end
	if self.phase == "ready" then
		self.phase = "running"
		self.phaseChanged:fire("running")
	end
	if self.phase == "running" then
		self.jumpBuffer = self.config.jumpBuffer
	end
end

function Sim:restartToReady()
	self:_reset(false)
	self.phaseChanged:fire("ready")
end

function Sim:_isDucking(): boolean
	return self.ducking and self.phase == "running"
end

function Sim:_speed(): number
	local ramp = math.clamp(self.distance / self.config.rampDistance, 0, 1)
	local speed = self.config.startSpeed + (self.config.maxSpeed - self.config.startSpeed) * ramp
	if self.boosting then
		speed *= self.config.boostMultiplier
	elseif self.slowing then
		speed *= self.config.slowMultiplier
	end
	return speed
end

function Sim:_dinoHit(): Hit
	local ducking = self:_isDucking()
	local metrics = self:_metricsFor(if ducking then "duck1" else "stand")
	local frac = if ducking then self.config.hitbox.duck else self.config.hitbox.stand
	return {
		x0 = self.x + metrics.width * frac.x0,
		x1 = self.x + metrics.width * frac.x1,
		y0 = self.y + metrics.height * frac.y0,
		y1 = self.y + metrics.height * frac.y1,
	}
end

function Sim:_pickEntry()
	local total = 0
	for _, entry in self.config.catalog do
		total += entry.weight
	end
	local roll = self:_rand() * total
	local acc = 0
	for _, entry in self.config.catalog do
		acc += entry.weight
		if roll <= acc then
			return entry
		end
	end
	return self.config.catalog[1]
end

function Sim:_spawnOne(x: number, entry): Obstacle
	local metrics = self:_metricsFor(entry.sprite)
	local y = 0
	if entry.family == "bird" then
		local stand = self:_metricsFor("stand")
		local duck = self:_metricsFor("duck1")
		local standTop = stand.height * self.config.hitbox.stand.y1
		local duckTop = duck.height * self.config.hitbox.duck.y1
		if entry.altitude == "high" then
			y = standTop + self.config.birdHighClearance
		else
			y = duckTop + self.config.birdClearance
		end
	end
	local frac = if entry.family == "bird" then self.config.hitbox.bird else self.config.hitbox.cactus
	local obstacle: Obstacle = {
		id = self.nextId,
		baseSprite = entry.sprite,
		flapSprite = entry.flap,
		frame = 0,
		anim = self:_rand() * self.config.flapInterval,
		x = x,
		y = y,
		width = metrics.width,
		height = metrics.height,
		family = entry.family,
		hit = {
			x0 = x + metrics.width * frac.x0,
			x1 = x + metrics.width * frac.x1,
			y0 = y + metrics.height * frac.y0,
			y1 = y + metrics.height * frac.y1,
		},
	}
	self.nextId += 1
	table.insert(self.obstacles, obstacle)
	return obstacle
end

function Sim:_spawnAhead(speed: number)
	local lead = self.x + self.config.spawnLead
	local guard = 0
	while self.nextSpawnX < lead and guard < 8 do
		guard += 1
		local entry = self:_pickEntry()
		local spawned = self:_spawnOne(self.nextSpawnX, entry)
		local right = spawned.x + spawned.width
		if entry.pairable and self:_rand() < self.config.pairChance then
			local second = self:_spawnOne(right + self.config.pairSpacing, self.config.pairEntry)
			right = second.x + second.width
		end
		local ramp = math.clamp(self.distance / self.config.rampDistance, 0, 1)
		local reaction = self.config.reactionStart + (self.config.reactionEnd - self.config.reactionStart) * ramp
		local gap = math.max(self.config.minGap, speed * reaction) + self:_rand() * self.config.gapJitter
		self.nextSpawnX = right + gap
	end
end

function Sim:_shiftHit(obstacle: Obstacle, dx: number)
	obstacle.x += dx
	obstacle.hit.x0 += dx
	obstacle.hit.x1 += dx
end

function Sim:_die()
	if self.phase ~= "running" then
		return
	end
	self.phase = "dead"
	self.vy = 0
	self.shake = 1
	self.cue = "die"
	self.deadTime = 0
	if self.score > self.highScore then
		self.highScore = self.score
	end
	self.phaseChanged:fire("dead")
	self.gameOver:fire(self.score, self.highScore)
end

function Sim:_frame(): string
	if self.phase ~= "running" then
		return "stand"
	end
	if self:_isDucking() then
		return if math.floor(self.legClock) % 2 == 0 then "duck1" else "duck2"
	end
	if not self.grounded then
		return "stand"
	end
	return if math.floor(self.legClock) % 2 == 0 then "run1" else "run2"
end

function Sim:_snapshot(speed: number): Snapshot
	local views = {}
	for index, obstacle in self.obstacles do
		local sprite = obstacle.baseSprite
		if obstacle.frame == 1 and obstacle.flapSprite then
			sprite = obstacle.flapSprite
		end
		views[index] = {
			id = obstacle.id,
			sprite = sprite,
			x = obstacle.x,
			y = obstacle.y,
		}
	end
	local ducking = self:_isDucking()
	local bob = 0
	if self.phase == "running" and self.grounded and not ducking then
		bob = math.abs(math.sin(self.runTime * self.config.bobFrequency * math.pi * 2)) * self.config.bobAmplitude
	elseif self.phase == "ready" then
		bob = math.abs(math.sin(self.idleTime * 2.2)) * 0.08
	end
	return {
		phase = self.phase,
		paused = self.paused,
		x = self.x,
		y = self.y,
		speed = speed,
		distance = self.distance,
		score = self.score,
		highScore = self.highScore,
		ducking = ducking,
		grounded = self.grounded,
		boosting = self.boosting and self.phase == "running",
		slowing = self.slowing and self.phase == "running" and not self.boosting,
		frame = self:_frame(),
		bob = bob,
		tilt = self.tilt,
		shake = self.shake,
		flash = self.flash,
		obstacles = views,
		cue = self.cue,
	}
end

function Sim:step(dt: number): Snapshot
	self.cue = nil
	if self.paused then
		local snap = self:_snapshot(0)
		self.presented:fire(snap)
		return snap
	end

	self.idleTime += dt
	self.flash = math.max(0, self.flash - dt * 4)

	if self.phase == "running" then
		local speed = self:_speed()
		self.runTime += dt
		local rate = if self:_isDucking() then self.config.duckRate else self.config.legRate
		self.legClock += dt * rate * (speed / self.config.startSpeed)

		if self.jumpBuffer > 0 then
			self.jumpBuffer -= dt
			if self.grounded then
				self.vy = self.config.jumpVelocity
				self.grounded = false
				self.y = 0.01
				self.jumpBuffer = 0
				self.cue = "jump"
			end
		end

		local gravity = self.config.gravity
		if not self.grounded and self:_isDucking() then
			gravity *= self.config.fastFallMultiplier
		end
		self.vy -= gravity * dt
		self.y += self.vy * dt
		if self.y <= 0 then
			self.y = 0
			self.vy = 0
			self.grounded = true
		end

		self.x += speed * dt
		self.distance += speed * dt

		local score = math.floor(self.distance * self.config.scorePerStud)
		if score ~= self.score then
			self.score = score
			if score > self.highScore then
				self.highScore = score
			end
			local milestone = math.floor(score / 100)
			if milestone > self._milestone and score >= 100 then
				self._milestone = milestone
				self.flash = 1
				if self.cue == nil then
					self.cue = "score"
				end
			end
		end

		self:_spawnAhead(speed)

		local keep = {}
		for _, obstacle in self.obstacles do
			if obstacle.flapSprite then
				obstacle.anim += dt
				if obstacle.anim >= self.config.flapInterval then
					obstacle.anim = 0
					obstacle.frame = 1 - obstacle.frame
				end
			end
			if obstacle.x + obstacle.width >= self.x - self.config.despawnBehind then
				table.insert(keep, obstacle)
			end
		end
		self.obstacles = keep

		local body = self:_dinoHit()
		-- Sweep the horizontal move so a fast frame cannot skip a thin cactus.
		local swept: Hit = {
			x0 = body.x0 - speed * dt,
			x1 = body.x1,
			y0 = body.y0,
			y1 = body.y1,
		}
		for _, obstacle in self.obstacles do
			if overlaps(swept, obstacle.hit) then
				self:_die()
				break
			end
		end

		if self.x > self.config.recenterAt then
			local shift = -self.config.recenterAt * 0.5
			self.x += shift
			self.nextSpawnX += shift
			for _, obstacle in self.obstacles do
				self:_shiftHit(obstacle, shift)
			end
		end

		local snap = self:_snapshot(if self.phase == "running" then speed else 0)
		if snap.cue then
			self.cued:fire(snap.cue)
		end
		self.presented:fire(snap)
		return snap
	end

	if self.phase == "dead" then
		self.deadTime += dt
		local blend = math.clamp(self.deadTime / 0.22, 0, 1)
		self.tilt = self.config.crashTilt * blend
		self.shake = math.max(0, self.shake - dt * 3.2)
	end

	local snap = self:_snapshot(0)
	if snap.cue then
		self.cued:fire(snap.cue)
	end
	self.presented:fire(snap)
	return snap
end

return Sim
