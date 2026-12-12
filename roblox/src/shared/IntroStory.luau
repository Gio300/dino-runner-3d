-- Engine-neutral intro data, mirrored from js/story/intro.js.
-- A Roblox client can require this module and drive the same timeline the web
-- sequencer uses: pick the phase, lerp camera keys (a key with cut = true snaps),
-- reveal caption characters, and show bubbles whose t has been reached.
-- virus.states are named moods. eye.slant squashes the O into an angry eye.
-- There are no brow lids. tint lerps the body from green to red.
-- Rendering stays in the Roblox adapter; this file is only the story.

local IntroStory = {
	id = "intro",
	version = 2,
	duration = 30,
	camera = {
		{
			t = 0,
			pos = { -2.2, 1.58, 2.9 },
			look = { 0.2, 1.02, 0.1 },
		},
		{
			t = 2.6,
			pos = { -1.75, 1.52, 2.5 },
			look = { 0.05, 1.08, 0.06 },
		},
		{
			t = 3.35,
			pos = { 1.4, 1.05, 1.82 },
			look = { -0.12, 1.16, 0.02 },
		},
		{
			t = 5.75,
			pos = { 1.02, 1, 1.55 },
			look = { -0.02, 1.2, -0.04 },
		},
		{
			t = 6.5,
			pos = { 0.42, 1.95, 2.5 },
			look = { 0, 1.22, -0.14 },
		},
		{
			t = 9,
			pos = { 0.12, 1.7, 2.2 },
			look = { 0, 1.22, -0.08 },
		},
		{
			t = 9.4,
			pos = { 0, 0.92, 1.85 },
			look = { 0, 0.9, -0.15 },
		},
		{
			t = 11.2,
			pos = { 0, 0.9, 0.52 },
			look = { 0, 0.9, -0.35 },
		},
		{
			t = 12,
			pos = { 0, 0.9, 0.04 },
			look = { 0, 0.9, -1 },
		},
		{
			t = 12.05,
			pos = { -6.4, 3.6, 10.6 },
			look = { 0.35, 1.2, 1.5 },
			cut = true,
		},
		{
			t = 15.2,
			pos = { -3.6, 2.8, 8.4 },
			look = { 0.15, 1.25, 1.9 },
		},
		{
			t = 18,
			pos = { -1.4, 2.3, 7.4 },
			look = { 0.1, 1.35, 1.6 },
		},
		{
			t = 18.05,
			pos = { 0.2, 0.85, 7.4 },
			look = { 0, 13.2, -8 },
			cut = true,
		},
		{
			t = 21.2,
			pos = { 0.45, 0.7, 7.8 },
			look = { 0, 12.6, -8 },
		},
		{
			t = 24,
			pos = { -0.1, 1.15, 8.2 },
			look = { 0.05, 11.8, -8 },
		},
		{
			t = 24.05,
			pos = { 16, 3.1, 15 },
			look = { 48, 56, -176 },
			cut = true,
		},
		{
			t = 27.2,
			pos = { 12, 3.6, 16 },
			look = { 36, 42, -140 },
		},
		{
			t = 29.6,
			pos = { -6.6, 4.6, 12.8 },
			look = { 4.2, 1.55, 2.1 },
		},
	},
	phases = {
		{
			id = "desk",
			t = 0,
		},
		{
			id = "push",
			t = 9,
		},
		{
			id = "digital",
			t = 12.05,
		},
		{
			id = "omen",
			t = 18,
		},
		{
			id = "anger",
			t = 21.2,
		},
		{
			id = "asteroid",
			t = 24,
		},
		{
			id = "handoff",
			t = 29.3,
		},
	},
	beats = {
		enter = 12.05,
		hangout = 12.05,
		omen = 18,
		panic = 21.15,
		asteroid = 24,
		run = 26.5,
	},
	captions = {
		{
			t = 0.8,
			dur = 7.8,
			charsPerSec = 14,
			text = "The owner is never here. They leave the computer running, and they just don't come back.",
		},
		{
			t = 12.5,
			dur = 5,
			charsPerSec = 16,
			text = "Inside the glass, the herd is hanging out. Nobody is watching.",
		},
		{
			t = 18.4,
			dur = 4.2,
			charsPerSec = 15,
			text = "The room above them goes quiet.",
		},
		{
			t = 24.5,
			dur = 4.6,
			charsPerSec = 15,
			text = "Far off, something enormous is coming. Run.",
		},
	},
	actors = {
		{
			id = "skip",
			style = "play",
			home = { 0.5, 0, 0.3 },
			player = true,
		},
		{
			id = "pip",
			style = "chat",
			home = { -2.2, 0, 1.6 },
		},
		{
			id = "moss",
			style = "chat",
			home = { 2.3, 0, 1.5 },
		},
		{
			id = "nib",
			style = "hop",
			home = { -1.15, 0, 3.2 },
		},
		{
			id = "dot",
			style = "bob",
			home = { 1.55, 0, 3.35 },
		},
		{
			id = "zip",
			style = "play",
			home = { 0.15, 0, 4.7 },
		},
	},
	bubbles = {
		{
			id = "h1",
			speaker = "pip",
			t = 12.9,
			dur = 2.4,
			text = "the owner left it on again",
		},
		{
			id = "h2",
			speaker = "moss",
			t = 13.7,
			dur = 2.2,
			text = "quiet in here",
		},
		{
			id = "h3",
			speaker = "nib",
			t = 14.8,
			dur = 2.3,
			text = "race you to the pylon",
		},
		{
			id = "h4",
			speaker = "zip",
			t = 15.7,
			dur = 2.1,
			text = "I'm playing",
		},
		{
			id = "h5",
			speaker = "skip",
			t = 16.6,
			dur = 2,
			text = "ha. nice grid.",
		},
		{
			id = "b1",
			speaker = "pip",
			t = 21.35,
			dur = 1.35,
			text = "AAAH!",
		},
		{
			id = "b2",
			speaker = "moss",
			t = 22.7,
			dur = 1.45,
			text = "not again!",
		},
		{
			id = "b3",
			speaker = "nib",
			t = 23.15,
			dur = 1.5,
			text = "who unplugged the sky?!",
		},
		{
			id = "b4",
			speaker = "dot",
			t = 24.15,
			dur = 1.3,
			text = "RUN!!",
		},
		{
			id = "b5",
			speaker = "zip",
			t = 26.55,
			dur = 1.3,
			text = "AAAH!",
		},
		{
			id = "v1",
			speaker = "virus",
			t = 21.7,
			dur = 2.1,
			glitch = true,
			text = "FINALLY... AN UNATTENDED MACHINE.",
		},
		{
			id = "v2",
			speaker = "virus",
			t = 24.55,
			dur = 2.1,
			glitch = true,
			text = "I WILL CORRUPT EVERY BYTE.",
		},
		{
			id = "v3",
			speaker = "virus",
			t = 27.1,
			dur = 2.2,
			glitch = true,
			text = "THIS COMPUTER IS MINE. PREPARE FOR DELETION.",
		},
	},
	virus = {
		rest = { 0, 14.2, -8 },
		seen = { 0, 12.1, -8 },
		states = {
			{
				id = "hidden",
				t = 0,
				eye = {
					intensity = 0,
					pulse = 0,
					squash = 1,
					slant = 0,
					flicker = false,
				},
				spin = 0,
				shake = 0,
				scalePulse = 0,
				cracks = 0,
			},
			{
				id = "ominous",
				t = 18,
				eye = {
					intensity = 0.85,
					pulse = 0.4,
					squash = 1,
					slant = 0,
					flicker = false,
				},
				spin = 0.16,
				shake = 0,
				scalePulse = 0,
				cracks = 0.45,
			},
			{
				id = "angry",
				t = 21.2,
				eye = {
					intensity = 2.3,
					pulse = 0,
					squash = 0.34,
					slant = 0.7,
					flicker = true,
				},
				spin = 0.04,
				shake = 0.1,
				scalePulse = 0.055,
				cracks = 1,
			},
		},
		tint = {
			{
				t = 0,
				rgb = { 0.07, 0.62, 0.16 },
			},
			{
				t = 20.6,
				rgb = { 0.1, 0.72, 0.2 },
			},
			{
				t = 21.55,
				rgb = { 1, 0.07, 0.03 },
			},
			{
				t = 30,
				rgb = { 1, 0.04, 0.02 },
			},
		},
	},
	audio = {
		bpm = 64,
		loopBeats = 8,
		bed = {
			{
				t = 0,
				v = 0,
			},
			{
				t = 1.6,
				v = 0.04,
			},
			{
				t = 7.5,
				v = 0.36,
			},
			{
				t = 12.2,
				v = 0.44,
			},
			{
				t = 17.2,
				v = 0.16,
			},
			{
				t = 18.3,
				v = 0,
			},
			{
				t = 25.8,
				v = 0,
			},
			{
				t = 28.8,
				v = 0.26,
			},
		},
		cues = {
			{
				id = "hum",
				t = 0,
				dur = 18.2,
				wave = "sine",
				midi = 43,
				gain = 0.026,
			},
			{
				id = "rumble",
				t = 18,
				dur = 12,
				wave = "sawtooth",
				midi = 30,
				gain = 0.042,
			},
		},
		tracks = {
			{
				id = "bass",
				wave = "square",
				gain = 0.028,
				notes = {
					{
						beat = 0,
						dur = 1.8,
						midi = 36,
					},
					{
						beat = 2,
						dur = 1.8,
						midi = 41,
					},
					{
						beat = 4,
						dur = 1.8,
						midi = 38,
					},
					{
						beat = 6,
						dur = 1.8,
						midi = 34,
					},
				},
			},
			{
				id = "lead",
				wave = "triangle",
				gain = 0.02,
				notes = {
					{
						beat = 0,
						dur = 0.7,
						midi = 67,
					},
					{
						beat = 1.5,
						dur = 0.6,
						midi = 70,
					},
					{
						beat = 3,
						dur = 1.1,
						midi = 74,
					},
					{
						beat = 5,
						dur = 0.7,
						midi = 70,
					},
					{
						beat = 6.5,
						dur = 1.2,
						midi = 67,
					},
				},
			},
			{
				id = "kick",
				wave = "sine",
				gain = 0.035,
				notes = {
					{
						beat = 0,
						dur = 0.14,
						midi = 36,
					},
					{
						beat = 4,
						dur = 0.14,
						midi = 36,
					},
				},
			},
			{
				id = "hat",
				noise = true,
				gain = 0.012,
				notes = {
					{
						beat = 2,
						dur = 0.04,
						midi = 0,
					},
					{
						beat = 6,
						dur = 0.04,
						midi = 0,
					},
				},
			},
		},
	},
	tutorial = {
		{
			id = "steer",
			prompt = "Tap LEFT or RIGHT to turn",
			["until"] = "steer",
			dur = 7,
		},
		{
			id = "jump",
			prompt = "JUMP over a cactus",
			["until"] = "jump",
			dur = 7,
		},
		{
			id = "duck",
			prompt = "DUCK under a low bird",
			["until"] = "duck",
			dur = 6,
		},
		{
			id = "boost",
			prompt = "Hold RUN to boost",
			["until"] = "boost",
			dur = 6,
		},
		{
			id = "camera",
			prompt = "Drag the screen to look around",
			["until"] = "camera",
			dur = 7,
		},
	},
}

return IntroStory
