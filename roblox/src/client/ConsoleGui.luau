-- Handheld console chrome, modeled on the Bird Box 3D phone layout.
-- Windowed mode masks the 3D view with a bezel and a control panel.
-- Fullscreen hides the shell and leaves translucent buttons over the view.
-- This module is the only place that builds the ScreenGui.

local UserInputService = game:GetService("UserInputService")

local ConsoleGui = {}

local SHELL = Color3.fromRGB(232, 232, 235)
local SHELL_DARK = Color3.fromRGB(214, 214, 218)
local INK = Color3.fromRGB(48, 50, 56)
local INK_DIM = Color3.fromRGB(132, 134, 140)
local WHITE = Color3.fromRGB(248, 248, 250)
local BEZEL = Color3.fromRGB(14, 14, 16)
local STRIP = Color3.fromRGB(30, 30, 33)
local BLUE = Color3.fromRGB(46, 120, 214)
local YELLOW = Color3.fromRGB(226, 168, 42)
local RED = Color3.fromRGB(186, 64, 70)
local YELLOW_INK = Color3.fromRGB(62, 42, 8)

local STEP_NAMES = { "SMALL", "MEDIUM", "LARGE", "X-LARGE", "MAX" }

local function font(family: string, weight: Enum.FontWeight)
	local ok, face = pcall(function()
		return Font.new(family, weight)
	end)
	if ok and face then
		return face
	end
	return Font.fromEnum(Enum.Font.GothamBold)
end

local FONT = font("rbxasset://fonts/families/BuilderSans.json", Enum.FontWeight.Medium)
local FONT_BOLD = font("rbxasset://fonts/families/BuilderSans.json", Enum.FontWeight.Bold)
local FONT_MONO = font("rbxasset://fonts/families/RobotoMono.json", Enum.FontWeight.Bold)

local function corner(parent: Instance, scale: number, offset: number)
	local ui = Instance.new("UICorner")
	ui.CornerRadius = UDim.new(scale, offset)
	ui.Parent = parent
end

local function stroke(parent: Instance, color: Color3, thickness: number)
	local ui = Instance.new("UIStroke")
	ui.Color = color
	ui.Thickness = thickness
	ui.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	ui.Parent = parent
end

local function fill(parent: Instance, color: Color3, z: number): Frame
	local frame = Instance.new("Frame")
	frame.BackgroundColor3 = color
	frame.BorderSizePixel = 0
	frame.ZIndex = z
	frame.Parent = parent
	return frame
end

local function label(parent: Instance, text: string, z: number): TextLabel
	local ui = Instance.new("TextLabel")
	ui.BackgroundTransparency = 1
	ui.Text = text
	ui.FontFace = FONT_BOLD
	ui.TextColor3 = INK
	ui.TextScaled = false
	ui.AutoLocalize = false
	ui.ZIndex = z
	ui.Parent = parent
	return ui
end

local function lighten(color: Color3, amount: number): Color3
	return color:Lerp(Color3.new(1, 1, 1), amount)
end

local function button(parent: Instance, text: string, color: Color3, ink: Color3, z: number): TextButton
	local ui = Instance.new("TextButton")
	ui.AutoButtonColor = false
	ui.Text = text
	ui.FontFace = FONT_BOLD
	ui.TextColor3 = ink
	ui.BackgroundColor3 = color
	ui.BorderSizePixel = 0
	ui.Selectable = false
	ui.AutoLocalize = false
	ui.ZIndex = z
	ui:SetAttribute("Rest", color)
	ui:SetAttribute("Pressed", color:Lerp(Color3.new(0, 0, 0), 0.18))
	ui.Parent = parent
	local gradient = Instance.new("UIGradient")
	gradient.Rotation = 90
	gradient.Color = ColorSequence.new(lighten(color, 0.28), color)
	gradient.Parent = ui
	return ui
end

local function place(gui: GuiObject, x: number, y: number, w: number, h: number)
	gui.Position = UDim2.fromOffset(math.floor(x), math.floor(y))
	gui.Size = UDim2.fromOffset(math.max(0, math.floor(w)), math.max(0, math.floor(h)))
end

local function padScore(n: number): string
	local text = tostring(math.max(0, math.floor(n)))
	if #text < 5 then
		return string.rep("0", 5 - #text) .. text
	end
	return text
end

local function powerText(paused: boolean): string
	if paused then
		return '<font color="#303238"><b>OFF</b></font>    ·    <font color="#84868C">ON</font>'
	end
	return '<font color="#84868C">OFF</font>    ·    <font color="#303238"><b>ON</b></font>'
end

function ConsoleGui.mount(parent: Instance, bus)
	local gui = Instance.new("ScreenGui")
	gui.Name = "DinoConsole"
	gui.ResetOnSpawn = false
	gui.IgnoreGuiInset = true
	gui.DisplayOrder = 20
	gui.ScreenOrientation = Enum.ScreenOrientation.Sensor
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	pcall(function()
		gui.ScreenInsets = Enum.ScreenInsets.None
	end)
	gui.Parent = parent

	local uiScale = Instance.new("UIScale")
	uiScale.Name = "Fit"
	uiScale.Parent = gui

	local root = Instance.new("Frame")
	root.Name = "Root"
	root.BackgroundTransparency = 1
	root.Size = UDim2.fromScale(1, 1)
	root.BorderSizePixel = 0
	root.Parent = gui

	local topFill = fill(root, SHELL, 1)
	local leftFill = fill(root, SHELL, 1)
	local rightFill = fill(root, SHELL, 1)
	local bottomFill = fill(root, SHELL, 1)
	local bezelTop = fill(root, BEZEL, 2)
	local bezelBottom = fill(root, BEZEL, 2)
	local bezelLeft = fill(root, BEZEL, 2)
	local bezelRight = fill(root, BEZEL, 2)
	local titleStrip = fill(root, STRIP, 2)

	local zControls = 4
	local power = button(root, "", SHELL, INK, zControls)
	power.RichText = true
	power.Text = powerText(false)
	power.TextSize = 13
	power.FontFace = FONT
	corner(power, 0, 6)

	local topTitle = label(root, "DINO RUNNER 3D", zControls)
	topTitle.FontFace = FONT
	topTitle.TextSize = 13
	topTitle.TextXAlignment = Enum.TextXAlignment.Center

	local soundPill = button(root, "SOUND", WHITE, INK, zControls)
	soundPill.TextSize = 12
	corner(soundPill, 1, 0)
	stroke(soundPill, SHELL_DARK, 1)

	local pausePill = button(root, "II  PAUSE", WHITE, INK, zControls)
	pausePill.TextSize = 13
	corner(pausePill, 1, 0)
	stroke(pausePill, SHELL_DARK, 1)

	local speaker = button(root, "SND", WHITE, INK, zControls)
	speaker.TextSize = 12
	corner(speaker, 1, 0)
	stroke(speaker, SHELL_DARK, 1)

	local touchLabel = label(root, "TOUCH CONTROLS", zControls)
	touchLabel.FontFace = FONT
	touchLabel.TextColor3 = INK_DIM
	touchLabel.TextSize = 12
	touchLabel.TextXAlignment = Enum.TextXAlignment.Center

	local bottomTitle = label(root, "D I N O   R U N N E R   3 D", zControls)
	bottomTitle.TextColor3 = Color3.fromRGB(236, 236, 238)
	bottomTitle.TextSize = 13
	bottomTitle.TextXAlignment = Enum.TextXAlignment.Center
	bottomTitle.ZIndex = 3

	local function dpadButton(symbol: string): TextButton
		local ui = button(root, symbol, WHITE, INK, zControls)
		corner(ui, 0, 10)
		stroke(ui, SHELL_DARK, 1)
		return ui
	end

	local dpadUp = dpadButton("^")
	local dpadDown = dpadButton("v")
	local dpadLeft = dpadButton("<")
	local dpadRight = dpadButton(">")

	local jumpBtn = button(root, "JUMP", BLUE, WHITE, zControls)
	local duckBtn = button(root, "DUCK", YELLOW, YELLOW_INK, zControls)
	local boostBtn = button(root, "BOOST", RED, WHITE, zControls)
	for _, action in { jumpBtn, duckBtn, boostBtn } do
		corner(action, 1, 0)
		stroke(action, Color3.new(1, 1, 1), 2)
		local padding = Instance.new("UIPadding")
		padding.Parent = action
	end
	local function subline(owner: TextButton, text: string)
		local sub = label(owner, text, zControls + 1)
		sub.Name = "Sub"
		sub.TextColor3 = owner.TextColor3
		sub.AnchorPoint = Vector2.new(0.5, 1)
		sub.Position = UDim2.new(0.5, 0, 1, -4)
		sub.Size = UDim2.new(1, -6, 0, 14)
		sub.TextXAlignment = Enum.TextXAlignment.Center
	end
	subline(duckBtn, "SLIDE")
	subline(boostBtn, "RUN")

	local windowBtn = button(root, "WINDOW", WHITE, INK, zControls)
	windowBtn.TextSize = 12
	corner(windowBtn, 1, 0)
	stroke(windowBtn, SHELL_DARK, 1)

	local hud = Instance.new("Frame")
	hud.Name = "Hud"
	hud.BackgroundTransparency = 1
	hud.BorderSizePixel = 0
	hud.Active = false
	hud.ZIndex = 3
	hud.Parent = root

	local flash = fill(hud, Color3.new(1, 1, 1), 1)
	flash.Size = UDim2.fromScale(1, 1)
	flash.BackgroundTransparency = 1
	flash.Active = false

	local score = label(hud, "HI 00000   00000", 2)
	local function meter(name: string, y: number)
		local frame = Instance.new("Frame")
		frame.Name = name
		frame.BackgroundColor3 = Color3.fromRGB(8, 8, 12)
		frame.BackgroundTransparency = 0.25
		frame.BorderSizePixel = 0
		frame.AnchorPoint = Vector2.new(1, 0)
		frame.Position = UDim2.new(1, -10, 0, y)
		frame.Size = UDim2.fromOffset(120, 8)
		frame.ZIndex = 5
		frame.Parent = hud
		local strokeUi = Instance.new("UIStroke")
		strokeUi.Color = Color3.new(1, 1, 1)
		strokeUi.Thickness = 1
		strokeUi.Parent = frame
		local fillBar = Instance.new("Frame")
		fillBar.Name = "Fill"
		fillBar.BackgroundColor3 = Color3.fromRGB(236, 250, 255)
		fillBar.BorderSizePixel = 0
		fillBar.Size = UDim2.fromScale(1, 1)
		fillBar.ZIndex = 6
		fillBar.Parent = frame
		return fillBar
	end
	local healthFill = meter("Health", 28)
	local staminaFill = meter("Stamina", 42)
	score.FontFace = FONT_MONO
	score.TextColor3 = Color3.new(1, 1, 1)
	score.TextXAlignment = Enum.TextXAlignment.Right
	score.AnchorPoint = Vector2.new(1, 0)
	score.Position = UDim2.new(1, -10, 0, 8)
	score.Size = UDim2.new(1, -20, 0, 26)
	score.TextSize = 20

	local banner = fill(hud, Color3.new(0, 0, 0), 2)
	banner.BackgroundTransparency = 0.4
	banner.AnchorPoint = Vector2.new(0.5, 0.5)
	banner.Position = UDim2.fromScale(0.5, 0.46)
	banner.Size = UDim2.fromScale(0.84, 0.36)
	corner(banner, 0, 14)

	local bannerTitle = label(banner, "DINO RUNNER 3D", 3)
	bannerTitle.TextColor3 = WHITE
	bannerTitle.Size = UDim2.new(1, -12, 0.34, 0)
	bannerTitle.Position = UDim2.fromScale(0, 0.06)
	bannerTitle.TextScaled = true
	bannerTitle.TextXAlignment = Enum.TextXAlignment.Center

	local bannerBody = label(banner, "TAP JUMP TO RUN", 3)
	bannerBody.TextColor3 = WHITE
	bannerBody.FontFace = FONT_MONO
	bannerBody.Size = UDim2.new(1, -12, 0.28, 0)
	bannerBody.Position = UDim2.fromScale(0, 0.38)
	bannerBody.TextScaled = true
	bannerBody.TextXAlignment = Enum.TextXAlignment.Center

	local touchHint = if UserInputService.TouchEnabled
		then "Blue jump    ·    Yellow duck    ·    Red boost"
		else "Space jump    ·    Down duck    ·    Right boost"
	local bannerHint = label(banner, touchHint, 3)
	bannerHint.TextColor3 = Color3.fromRGB(210, 214, 220)
	bannerHint.FontFace = FONT
	bannerHint.Size = UDim2.new(1, -16, 0.22, 0)
	bannerHint.Position = UDim2.fromScale(0, 0.7)
	bannerHint.TextScaled = true
	bannerHint.TextXAlignment = Enum.TextXAlignment.Center

	local dimmer = fill(root, Color3.new(0, 0, 0), 6)
	dimmer.BackgroundTransparency = 0.45
	dimmer.Visible = false
	dimmer.Active = true
	dimmer.Size = UDim2.fromScale(1, 1)

	local card = fill(root, SHELL, 7)
	card.Visible = false
	card.AutomaticSize = Enum.AutomaticSize.Y
	card.AnchorPoint = Vector2.new(0.5, 0.5)
	corner(card, 0, 16)
	stroke(card, SHELL_DARK, 1)
	local cardPad = Instance.new("UIPadding")
	cardPad.PaddingTop = UDim.new(0, 14)
	cardPad.PaddingBottom = UDim.new(0, 14)
	cardPad.PaddingLeft = UDim.new(0, 14)
	cardPad.PaddingRight = UDim.new(0, 14)
	cardPad.Parent = card
	local list = Instance.new("UIListLayout")
	list.FillDirection = Enum.FillDirection.Vertical
	list.HorizontalAlignment = Enum.HorizontalAlignment.Center
	list.Padding = UDim.new(0, 8)
	list.SortOrder = Enum.SortOrder.LayoutOrder
	list.Parent = card

	local function cardButton(text: string, order: number, widthScale: number): TextButton
		local ui = button(card, text, WHITE, INK, 8)
		ui.LayoutOrder = order
		ui.Size = UDim2.new(widthScale, 0, 0, 36)
		ui.TextSize = 14
		corner(ui, 1, 0)
		stroke(ui, SHELL_DARK, 1)
		return ui
	end

	local pausedTitle = label(card, "PAUSED", 8)
	pausedTitle.LayoutOrder = 1
	pausedTitle.Size = UDim2.new(1, 0, 0, 28)
	pausedTitle.TextSize = 22
	pausedTitle.TextXAlignment = Enum.TextXAlignment.Center

	local screenLabel = label(card, "SCREEN", 8)
	screenLabel.LayoutOrder = 2
	screenLabel.TextColor3 = INK_DIM
	screenLabel.FontFace = FONT
	screenLabel.Size = UDim2.new(1, 0, 0, 16)
	screenLabel.TextSize = 12
	screenLabel.TextXAlignment = Enum.TextXAlignment.Center

	local stepRow = Instance.new("Frame")
	stepRow.BackgroundTransparency = 1
	stepRow.LayoutOrder = 3
	stepRow.Size = UDim2.new(1, 0, 0, 36)
	stepRow.Parent = card
	local smaller = cardButton("−", 0, 0)
	smaller.Parent = stepRow
	smaller.Size = UDim2.fromOffset(44, 36)
	smaller.Position = UDim2.new(0, 0, 0, 0)
	local stepName = label(stepRow, "LARGE", 8)
	stepName.Size = UDim2.new(1, -100, 1, 0)
	stepName.Position = UDim2.fromOffset(50, 0)
	stepName.TextXAlignment = Enum.TextXAlignment.Center
	stepName.TextSize = 16
	local bigger = cardButton("+", 0, 0)
	bigger.Parent = stepRow
	bigger.AnchorPoint = Vector2.new(1, 0)
	bigger.Position = UDim2.fromScale(1, 0)
	bigger.Size = UDim2.fromOffset(44, 36)

	local fullscreenBtn = cardButton("FULLSCREEN", 4, 1)
	local soundBtn = cardButton("SOUND ON", 5, 1)
	local resumeBtn = cardButton("RESUME", 6, 1)
	resumeBtn.BackgroundColor3 = BLUE
	resumeBtn.TextColor3 = WHITE
	resumeBtn:SetAttribute("Rest", BLUE)
	resumeBtn:SetAttribute("Pressed", BLUE:Lerp(Color3.new(0, 0, 0), 0.18))
	local resumeGradient = resumeBtn:FindFirstChildOfClass("UIGradient")
	if resumeGradient then
		resumeGradient.Color = ColorSequence.new(lighten(BLUE, 0.25), BLUE)
	end
	local restartBtn = cardButton("RESTART", 7, 1)

	local function suppressFor(seconds: number)
		bus.suppressJump = true
		task.delay(seconds, function()
			bus.suppressJump = false
		end)
	end

	local function pressColor(ui: TextButton, down: boolean)
		local color = if down then ui:GetAttribute("Pressed") else ui:GetAttribute("Rest")
		if typeof(color) == "Color3" then
			ui.BackgroundColor3 = color
		end
	end

	local function bindHold(ui: TextButton, control: string)
		ui.InputBegan:Connect(function(input)
			if input.UserInputType ~= Enum.UserInputType.MouseButton1 and input.UserInputType ~= Enum.UserInputType.Touch then
				return
			end
			bus.suppressJump = true
			bus.setHeld("pad-" .. control, control, true)
			pressColor(ui, true)
		end)
		ui.InputEnded:Connect(function(input)
			if input.UserInputType ~= Enum.UserInputType.MouseButton1 and input.UserInputType ~= Enum.UserInputType.Touch then
				return
			end
			bus.setHeld("pad-" .. control, control, false)
			pressColor(ui, false)
			suppressFor(0.18)
		end)
	end

	local function bindTap(ui: TextButton, fn)
		ui.InputBegan:Connect(function(input)
			if input.UserInputType ~= Enum.UserInputType.MouseButton1 and input.UserInputType ~= Enum.UserInputType.Touch then
				return
			end
			pressColor(ui, true)
			fn()
			suppressFor(0.18)
		end)
		ui.InputEnded:Connect(function(input)
			if input.UserInputType ~= Enum.UserInputType.MouseButton1 and input.UserInputType ~= Enum.UserInputType.Touch then
				return
			end
			pressColor(ui, false)
		end)
	end

	local function bindJump(ui: TextButton, source: string)
		ui.InputBegan:Connect(function(input)
			if input.UserInputType ~= Enum.UserInputType.MouseButton1 and input.UserInputType ~= Enum.UserInputType.Touch then
				return
			end
			pressColor(ui, true)
			bus.setHeld(source, "jump", true)
			bus.queueJump()
			suppressFor(0.18)
		end)
		ui.InputEnded:Connect(function(input)
			if input.UserInputType ~= Enum.UserInputType.MouseButton1 and input.UserInputType ~= Enum.UserInputType.Touch then
				return
			end
			pressColor(ui, false)
			bus.setHeld(source, "jump", false)
		end)
	end

	bindJump(dpadUp, "pad-up")
	bindJump(jumpBtn, "pad-jump")
	bindHold(dpadDown, "duck")
	bindTap(dpadLeft, function()
		bus.queueTurn(1)
	end)
	bindTap(dpadRight, function()
		bus.queueTurn(-1)
	end)
	bindHold(duckBtn, "duck")
	bindHold(boostBtn, "boost")

	local function click(fn)
		return function()
			bus.command:fire({ kind = "cue", name = "click" })
			fn()
		end
	end

	bindTap(power, click(function()
		bus.command:fire({ kind = "pause" })
	end))
	bindTap(pausePill, click(function()
		bus.command:fire({ kind = "pause" })
	end))
	bindTap(soundPill, click(function()
		bus.setPref("sound", not bus.prefs.sound)
	end))
	bindTap(speaker, click(function()
		bus.setPref("sound", not bus.prefs.sound)
	end))
	bindTap(windowBtn, click(function()
		bus.setPref("fullscreen", false)
	end))
	bindTap(smaller, click(function()
		bus.setPref("screenStep", math.clamp((bus.prefs.screenStep or 3) - 1, 1, 5))
	end))
	bindTap(bigger, click(function()
		bus.setPref("screenStep", math.clamp((bus.prefs.screenStep or 3) + 1, 1, 5))
	end))
	bindTap(fullscreenBtn, click(function()
		bus.setPref("fullscreen", not bus.prefs.fullscreen)
	end))
	bindTap(soundBtn, click(function()
		bus.setPref("sound", not bus.prefs.sound)
	end))
	bindTap(resumeBtn, click(function()
		if bus.paused then
			bus.command:fire({ kind = "pause" })
		end
	end))
	bindTap(restartBtn, click(function()
		bus.command:fire({ kind = "restart" })
	end))

	local holdBits = { dpadUp, dpadDown, dpadLeft, dpadRight, jumpBtn, duckBtn, boostBtn, pausePill, soundPill, speaker, power, windowBtn }

	local function fitAction(ui: TextButton, size: number)
		local sub = ui:FindFirstChild("Sub")
		local padding = ui:FindFirstChildOfClass("UIPadding")
		if sub and sub:IsA("TextLabel") and sub.Text ~= "" then
			ui.TextYAlignment = Enum.TextYAlignment.Top
			ui.TextSize = math.max(12, math.floor(size * 0.2))
			sub.TextSize = math.max(9, math.floor(size * 0.12))
			if padding then
				padding.PaddingTop = UDim.new(0, math.floor(size * 0.24))
			end
		else
			ui.TextYAlignment = Enum.TextYAlignment.Center
			ui.TextSize = math.max(13, math.floor(size * 0.22))
			if padding then
				padding.PaddingTop = UDim.new(0, 0)
			end
		end
	end

	local function setTranslucent(on: boolean)
		local alpha = if on then 0.22 else 0
		for _, ui in holdBits do
			ui.BackgroundTransparency = alpha
			local gradient = ui:FindFirstChildOfClass("UIGradient")
			if gradient then
				gradient.Transparency = NumberSequence.new(alpha)
			end
		end
	end

	-- mode: "both" (portrait), "dpad" (left column), or "actions" (right column).
	local function placeCluster(areaX, areaY, areaW, areaH, translucent: boolean, mode: string?)
		local showDpad = mode ~= "actions"
		local showActions = mode ~= "dpad"
		local cell = math.clamp(math.floor(math.min(areaH * 0.3, areaW * (if showActions then 0.16 else 0.3))), 42, 76)
		local blue = math.clamp(math.floor(math.min(areaH * 0.48, areaW * (if showDpad then 0.28 else 0.42))), 64, 112)
		blue = math.min(blue, math.max(56, math.floor((areaH - 12) / 1.75)))
		local gap = math.floor(cell * 0.16)
		local cluster = cell * 3 + gap * 2
		local yellow = math.floor(blue * 0.76)
		local red = math.floor(blue * 0.6)
		local need = 0
		if showDpad then
			need += cluster
		end
		if showActions then
			need += yellow + blue + gap * 2
		end
		if showDpad and showActions then
			need += gap
		end
		if need > areaW and need > 0 then
			local scale = areaW / need
			cell = math.max(40, math.floor(cell * scale))
			blue = math.max(58, math.floor(blue * scale))
			yellow = math.floor(blue * 0.76)
			red = math.floor(blue * 0.6)
			gap = math.floor(cell * 0.16)
			cluster = cell * 3 + gap * 2
		end
		if showDpad then
			local dpadX = areaX + math.max(0, math.floor((areaW - cluster) / 2))
			if showActions then
				dpadX = areaX
			end
			local dpadY = areaY + math.max(0, math.floor((areaH - cluster) / 2))
			place(dpadUp, dpadX + cell + gap, dpadY, cell, cell)
			place(dpadLeft, dpadX, dpadY + cell + gap, cell, cell)
			place(dpadRight, dpadX + 2 * (cell + gap), dpadY + cell + gap, cell, cell)
			place(dpadDown, dpadX + cell + gap, dpadY + 2 * (cell + gap), cell, cell)
			for _, ui in { dpadUp, dpadDown, dpadLeft, dpadRight } do
				ui.TextSize = math.floor(cell * 0.42)
			end
		end
		if showActions then
			local blueX = areaX + areaW - blue
			local blueY = areaY + areaH - blue
			local yellowX = blueX - yellow - math.max(10, math.floor(blue * 0.14))
			local yellowY = blueY + math.floor((blue - yellow) * 0.35)
			local redX = blueX + blue - red
			local redY = math.max(areaY, blueY - red - math.max(8, math.floor(blue * 0.1)))
			place(jumpBtn, blueX, blueY, blue, blue)
			place(duckBtn, yellowX, yellowY, yellow, yellow)
			place(boostBtn, redX, redY, red, red)
			fitAction(jumpBtn, blue)
			fitAction(duckBtn, yellow)
			fitAction(boostBtn, red)
		end
		setTranslucent(translucent)
	end

	local function refreshLabels()
		local step = math.clamp(bus.prefs.screenStep or 3, 1, 5)
		stepName.Text = STEP_NAMES[step] or "LARGE"
		local soundOn = bus.prefs.sound ~= false
		soundPill.Text = if soundOn then "SOUND" else "MUTED"
		speaker.Text = if soundOn then "SND" else "OFF"
		soundBtn.Text = if soundOn then "SOUND ON" else "SOUND OFF"
		fullscreenBtn.Text = if bus.prefs.fullscreen then "EXIT FULLSCREEN" else "FULLSCREEN"
		power.Text = powerText(bus.paused)
	end

	local function layout()
		local cameraForScale = workspace.CurrentCamera
		local viewport = if cameraForScale then cameraForScale.ViewportSize else root.AbsoluteSize
		local rawW = viewport.X
		local rawH = viewport.Y
		if rawW < 8 or rawH < 8 then
			return
		end
		uiScale.Scale = math.clamp(math.min(rawW, rawH) / 900, 0.78, 1.15)
		local w = rawW / uiScale.Scale
		local h = rawH / uiScale.Scale
		local fullscreen = bus.prefs.fullscreen == true
		local step = math.clamp(math.floor(bus.prefs.screenStep or 3), 1, 5)
		local t = (step - 1) / 4
		local landscape = w > h * 1.12
		local guiInset = game:GetService("GuiService"):GetGuiInset()
		local padTop = math.max(8, guiInset.Y)
		local padBottom = 12
		refreshLabels()

		local hole = { x = 0, y = 0, w = w, h = h }
		if not fullscreen then
			if landscape then
				local topH = 34
				local titleH = 26
				local side = math.floor(math.clamp(w * (0.24 - 0.05 * t), 132, 240))
				local rightW = math.floor(side * 1.15)
				local bezel = 8
				hole = {
					x = side + bezel,
					y = padTop + topH + bezel,
					w = w - side - rightW - bezel * 2,
					h = h - padTop - padBottom - topH - titleH - bezel * 2,
				}
				place(power, 8, padTop + (topH - 24) / 2, math.min(104, side - 16), 24)
				place(pausePill, w - rightW + 6, padTop + (topH - 28) / 2, 72, 28)
				place(soundPill, w - 78, padTop + (topH - 26) / 2, 70, 26)
				place(topTitle, side, padTop, w - side - rightW, topH)
				touchLabel.Visible = false
				local columnTop = padTop + topH + 8
				local columnH = h - padTop - padBottom - topH - titleH - 16
				placeCluster(10, columnTop, side - 16, columnH, false, "dpad")
				placeCluster(w - rightW + 8, columnTop, rightW - 16, columnH, false, "actions")
			else
				local topH = 36
				local titleH = 30
				local share = 0.46 + 0.26 * t
				local screenH = math.floor((h - padTop - padBottom - topH - titleH) * share)
				local bezel = 9
				hole = {
					x = bezel,
					y = padTop + topH + bezel,
					w = w - bezel * 2,
					h = screenH - bezel * 2,
				}
				place(power, 10, padTop + (topH - 24) / 2, 112, 24)
				place(topTitle, 120, padTop, math.max(40, w - 230), topH)
				place(soundPill, w - 88, padTop + (topH - 26) / 2, 76, 26)
				local panelY = padTop + topH + screenH
				local panelH = h - padBottom - titleH - panelY
				place(pausePill, 12, panelY + 8, 108, 32)
				place(speaker, w - 58, panelY + 8, 46, 32)
				place(touchLabel, 120, panelY + 8, math.max(40, w - 190), 32)
				touchLabel.Visible = true
				placeCluster(12, panelY + 46, w - 24, math.max(120, panelH - 54), false)
			end
			local stripH = if landscape then 26 else 30
			place(titleStrip, 0, h - padBottom - stripH, w, stripH)
			place(bottomTitle, 0, titleStrip.Position.Y.Offset, w, titleStrip.Size.Y.Offset)
		else
			local header = padTop + 40
			place(power, 10, padTop + 6, 112, 26)
			place(pausePill, 130, padTop + 6, 108, 28)
			place(windowBtn, w - 96, padTop + 6, 84, 28)
			place(soundPill, w - 186, padTop + 6, 82, 28)
			speaker.Visible = false
			touchLabel.Visible = false
			if landscape then
				local columnW = math.clamp(math.floor(w * 0.22), 140, 220)
				placeCluster(8, header, columnW, h - header - padBottom - 8, true, "dpad")
				placeCluster(w - columnW - 8, header, columnW, h - header - padBottom - 8, true, "actions")
			else
				local band = math.clamp(math.floor(h * 0.34), 168, 280)
				placeCluster(12, h - padBottom - band, w - 24, band - 8, true)
			end
		end

		place(hud, hole.x, hole.y, hole.w, hole.h)
		local camera = workspace.CurrentCamera
		local shortSide = if camera then math.min(camera.ViewportSize.X, camera.ViewportSize.Y) else math.min(w, h)
		uiScale.Scale = math.clamp(shortSide / 800, 0.72, 1.15)
		windowBtn.Visible = fullscreen
		speaker.Visible = not fullscreen and not landscape
		soundPill.Visible = (not fullscreen) or w >= 500
		hole.w = math.max(20, hole.w)
		hole.h = math.max(20, hole.h)
		titleStrip.Visible = not fullscreen
		bottomTitle.Visible = not fullscreen
		topTitle.Visible = not fullscreen
		for _, piece in { topFill, leftFill, rightFill, bottomFill, bezelTop, bezelBottom, bezelLeft, bezelRight } do
			piece.Visible = not fullscreen
		end

		if not fullscreen then
			place(topFill, 0, 0, w, hole.y)
			place(leftFill, 0, hole.y, hole.x, hole.h)
			place(rightFill, hole.x + hole.w, hole.y, w - (hole.x + hole.w), hole.h)
			place(bottomFill, 0, hole.y + hole.h, w, h - (hole.y + hole.h))
			local thickness = 8
			place(bezelTop, hole.x - thickness, hole.y - thickness, hole.w + thickness * 2, thickness)
			place(bezelBottom, hole.x - thickness, hole.y + hole.h, hole.w + thickness * 2, thickness)
			place(bezelLeft, hole.x - thickness, hole.y, thickness, hole.h)
			place(bezelRight, hole.x + hole.w, hole.y, thickness, hole.h)
		end

		place(hud, hole.x, hole.y, hole.w, hole.h)
		card.Position = UDim2.fromOffset(hole.x + hole.w * 0.5, hole.y + hole.h * 0.5)
		card.Size = UDim2.fromOffset(math.clamp(hole.w - 28, 180, 320), 0)

		local camera = workspace.CurrentCamera
		local viewport = if camera then camera.ViewportSize else Vector2.new(w, h)
		if viewport.X < 1 or viewport.Y < 1 then
			viewport = Vector2.new(w, h)
		end
		local origin = root.AbsolutePosition
		bus.view.x = (origin.X + hole.x) / viewport.X
		bus.view.y = (origin.Y + hole.y) / viewport.Y
		bus.view.w = hole.w / viewport.X
		bus.view.h = hole.h / viewport.Y
		bus.view.fullscreen = fullscreen
	end

	local shownScore = ""
	local shownPaused = false
	local function present(snap)
		local line = "HI " .. padScore(snap.highScore) .. "   " .. padScore(snap.score)
		if line ~= shownScore then
			score.Text = line
			shownScore = line
		end
		local healthMax = snap.healthMax or 4
		local staminaMax = snap.staminaMax or 1
		healthFill.Size = UDim2.fromScale(math.clamp((snap.health or healthMax) / healthMax, 0, 1), 1)
		staminaFill.Size = UDim2.fromScale(math.clamp((snap.stamina or staminaMax) / staminaMax, 0, 1), 1)
		healthFill.BackgroundColor3 = if (snap.health or healthMax) <= 1
			then Color3.fromRGB(255, 90, 110)
			else Color3.fromRGB(236, 250, 255)
		flash.BackgroundTransparency = 1 - (snap.flash or 0) * 0.32
		local paused = snap.paused == true
		if paused ~= shownPaused then
			shownPaused = paused
			power.Text = powerText(paused)
			card.Visible = paused
			dimmer.Visible = paused
		end
		local showBanner = snap.phase ~= "running" and not paused
		banner.Visible = showBanner
		if snap.phase == "dead" then
			bannerTitle.Text = "GAME OVER"
			bannerBody.Text = padScore(snap.score) .. "\nHI " .. padScore(snap.highScore)
			bannerHint.Text = "TAP JUMP TO RESTART"
			bannerHint.TextTransparency = 0
		elseif snap.phase == "ready" then
			bannerTitle.Text = "DINO RUNNER 3D"
			bannerBody.Text = "TAP JUMP TO RUN"
			bannerHint.Text = touchHint
			bannerHint.TextTransparency = 0.05 + 0.4 * (0.5 + 0.5 * math.sin(os.clock() * 3))
		end
	end

	bus.presented:connect(present)
	bus.settings:connect(function()
		layout()
	end)
	root:GetPropertyChangedSignal("AbsoluteSize"):Connect(layout)
	task.defer(layout)
	return gui
end

return ConsoleGui
