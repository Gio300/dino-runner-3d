-- Tuning knobs for Dino Runner 3D.
-- Numbers and tables only, so a web port can copy this file as-is.
-- Distances are in studs (1 stud = 1 world unit). Time is seconds.

local Config = {
	voxel = {
		stride = 0.46,
		depth = 1.15,
		gap = 0.05,
	},

	palette = {
		dino = { 186, 186, 192 },
		eye = { 14, 14, 16 },
		neon = { 236, 244, 255 },
		ground = { 2, 2, 4 },
		obstacle = { 6, 6, 8 },
		fog = { 0, 0, 0 },
	},

	camera = {
		fov = 52,
		back = -13,
		up = 7.6,
		side = 28,
		lookAhead = 7,
		lookUp = 2.8,
	},

	startSpeed = 34,
	maxSpeed = 70,
	rampDistance = 2800,
	boostMultiplier = 1.38,
	slowMultiplier = 0.64,

	jumpVelocity = 46,
	gravity = 80,
	fastFallMultiplier = 2.35,
	jumpBuffer = 0.12,

	scorePerStud = 0.28,

	firstObstacleDistance = 58,
	spawnLead = 150,
	despawnBehind = 36,
	reactionStart = 1.22,
	reactionEnd = 0.8,
	minGap = 28,
	gapJitter = 18,
	pairChance = 0.4,
	pairSpacing = 6.5,
	birdClearance = 0.45,
	birdHighClearance = 0.85,

	legRate = 12,
	duckRate = 8,
	bobFrequency = 2.4,
	bobAmplitude = 0.16,
	flapInterval = 0.2,

	restartDelay = 0.45,
	crashTilt = 0.5,
	recenterAt = 4000,

	seed = 24681357,

	-- Fractions of each sprite's width/height. Smaller than the art on purpose.
	hitbox = {
		stand = { x0 = 0.2, x1 = 0.9, y0 = 0.04, y1 = 0.9 },
		duck = { x0 = 0.08, x1 = 0.94, y0 = 0.06, y1 = 0.82 },
		cactus = { x0 = 0.1, x1 = 0.9, y0 = 0, y1 = 0.86 },
		bird = { x0 = 0.3, x1 = 0.96, y0 = 0.2, y1 = 0.76 },
	},

	catalog = {
		{ sprite = "cactusSmall0", weight = 3, family = "cactus", pairable = true },
		{ sprite = "cactusSmall2", weight = 2, family = "cactus", pairable = true },
		{ sprite = "cactusSmall4", weight = 2, family = "cactus", pairable = true },
		{ sprite = "cactusLarge0", weight = 2, family = "cactus", pairable = false },
		{ sprite = "cactusLarge2", weight = 2, family = "cactus", pairable = false },
		{ sprite = "cactusLarge4", weight = 1, family = "cactus", pairable = false },
		{ sprite = "bird1", flap = "bird2", weight = 2, family = "bird", altitude = "low" },
		{ sprite = "bird1", flap = "bird2", weight = 1, family = "bird", altitude = "high" },
	},

	pairEntry = { sprite = "cactusSmall2", family = "cactus", weight = 0, pairable = false },
}

return Config
