(function() {
	"use strict";

	/* ============ 用户系统 ============ */
	const USERS_KEY = "wuwa_users_v1",
		SESSION_KEY = "wuwa_session_user",
		LAST_CRED_KEY = "wuwa_last_credentials";
	const seedUsers = [{
		username: "admin",
		password: "wuwa@2026",
		role: "admin",
		nickname: "站长",
		securityQuestion: "站长默认密保",
		securityAnswer: "wuwa"
	}];
	let users = [],
		currentUser = null;

	function validatePassword(pwd) {
		if (typeof pwd !== "string" || !pwd) return "请输入密码";
		if (pwd.length < 6) return "密码长度至少 6 位";
		if (/\s/.test(pwd)) return "密码不能包含空格";
		if (!/[A-Za-z]/.test(pwd)) return "密码必须包含字母";
		if (!/[0-9]/.test(pwd)) return "密码必须包含数字";
		if (!/[^A-Za-z0-9]/.test(pwd)) return "密码必须包含符号";
		if (!/^[\x21-\x7E]+$/.test(pwd)) return "密码只能包含字母、数字和符号";
		return null;
	}

	function saveLastCredentials(u, p) {
		try {
			localStorage.setItem(LAST_CRED_KEY, JSON.stringify({
				username: u,
				password: p
			}))
		} catch (e) {}
	}

	function loadLastCredentials() {
		try {
			const r = localStorage.getItem(LAST_CRED_KEY);
			if (r) return JSON.parse(r)
		} catch (e) {}
		return null
	}

	function loadUsers() {
		try {
			const raw = localStorage.getItem(USERS_KEY);
			if (raw) {
				const arr = JSON.parse(raw);
				if (Array.isArray(arr) && arr.length) {
					const migrated = arr.map(u => ({
						username: u.username,
						password: u.password,
						role: u.role || "customer",
						nickname: u.nickname || u.username,
						securityQuestion: u.securityQuestion || "",
						securityAnswer: u.securityAnswer || ""
					}));
					let changed = false;
					migrated.forEach(u => {
						if (u.username === "admin" && u.password === "wuwa2026") {
							u.password = "wuwa@2026";
							changed = true
						}
					});
					if (changed) {
						localStorage.setItem(USERS_KEY, JSON.stringify(migrated));
						const cred = loadLastCredentials();
						if (cred && cred.username === "admin" && cred.password === "wuwa2026") saveLastCredentials(
							"admin", "wuwa@2026")
					}
					return migrated;
				}
			}
		} catch (e) {}
		const seed = seedUsers.map(u => ({
			...u
		}));
		try {
			localStorage.setItem(USERS_KEY, JSON.stringify(seed))
		} catch (e) {}
		return seed;
	}

	function saveUsers() {
		try {
			localStorage.setItem(USERS_KEY, JSON.stringify(users))
		} catch (e) {}
	}

	function isAdmin() {
		return !!(currentUser && currentUser.role === "admin")
	}

	function loadSession() {
		try {
			const s = sessionStorage.getItem(SESSION_KEY);
			if (s) {
				const u = JSON.parse(s);
				const found = users.find(x => x.username === u.username);
				if (found) {
					currentUser = {
						username: found.username,
						role: found.role,
						nickname: found.nickname || found.username
					};
					return true
				}
			}
		} catch (e) {}
		return false;
	}

	function saveSession(user) {
		try {
			sessionStorage.setItem(SESSION_KEY, JSON.stringify({
				username: user.username
			}))
		} catch (e) {}
	}

	function clearSession() {
		try {
			sessionStorage.removeItem(SESSION_KEY)
		} catch (e) {}
	}

	const authOverlay = document.getElementById("authOverlay"),
		authTitle = document.getElementById("authTitle"),
		authTabs = document.getElementById("authTabs");

	function showAuthOverlay() {
		authOverlay.classList.remove("hidden");
		setAuthMode("login");
		fillLastCredentials()
	}

	function hideAuthOverlay() {
		authOverlay.classList.add("hidden")
	}

	function fillLastCredentials() {
		const cred = loadLastCredentials();
		if (cred && cred.username) {
			document.getElementById("loginUsername").value = cred.username;
			document.getElementById("loginPassword").value = cred.password || ""
		}
	}

	function setAuthMode(mode) {
		document.querySelectorAll(".auth-tab").forEach(t => t.classList.toggle("active", t.dataset.tab === mode));
		if (mode === "forgot") {
			authTabs.style.display = "none";
			authTitle.textContent = "找回密码"
		} else {
			authTabs.style.display = "";
			authTitle.textContent = "鸣潮 · 角色攻略"
		}
		document.getElementById("loginForm").style.display = mode === "login" ? "" : "none";
		document.getElementById("registerForm").style.display = mode === "register" ? "" : "none";
		document.getElementById("forgotForm").style.display = mode === "forgot" ? "" : "none";
		if (mode === "forgot") forgotReset();
	}
	document.querySelectorAll(".auth-tab").forEach(tab => tab.addEventListener("click", () => setAuthMode(tab
		.dataset.tab)));
	document.getElementById("forgotLink").addEventListener("click", e => {
		e.preventDefault();
		setAuthMode("forgot")
	});
	document.getElementById("forgotBackToLogin").addEventListener("click", e => {
		e.preventDefault();
		setAuthMode("login")
	});

	document.getElementById("loginForm").addEventListener("submit", e => {
		e.preventDefault();
		const username = document.getElementById("loginUsername").value.trim(),
			password = document.getElementById("loginPassword").value;
		if (!username || !password) return;
		const found = users.find(u => u.username.toLowerCase() === username.toLowerCase());
		if (!found) {
			alert("用户不存在，请先注册");
			return
		}
		if (found.password !== password) {
			alert("密码错误");
			return
		}
		currentUser = {
			username: found.username,
			role: found.role,
			nickname: found.nickname || found.username
		};
		saveSession(currentUser);
		saveLastCredentials(username, password);
		hideAuthOverlay();
		updateUserUI();
		render();
		ensureWallpaperUrls().then(() => applyWallpaper());
		ensureBgMusicUrl().then(() => {
			updateBgPlayerUI();
			applyBgMusicAndPlay(bgMusic.wantPlay === true)
		});
	});

	document.getElementById("registerForm").addEventListener("submit", e => {
		e.preventDefault();
		const username = document.getElementById("regUsername").value.trim(),
			password = document.getElementById("regPassword").value,
			password2 = document.getElementById("regPassword2").value;
		const question = document.getElementById("regQuestion").value.trim(),
			answer = document.getElementById("regAnswer").value.trim();
		if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
			alert("用户名需为 3-20 位字母、数字或下划线");
			return
		}
		const pwdErr = validatePassword(password);
		if (pwdErr) {
			alert(pwdErr);
			return
		}
		if (password !== password2) {
			alert("两次输入的密码不一致");
			return
		}
		if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
			alert("用户名已被注册，请换一个");
			return
		}
		if (question && !answer) {
			alert("填写了密保问题，请同时填写密保答案");
			return
		}
		if (answer && !question) {
			alert("填写了密保答案，请同时填写密保问题");
			return
		}
		const newUser = {
			username,
			password,
			role: "customer",
			nickname: username,
			securityQuestion: question,
			securityAnswer: answer
		};
		users.push(newUser);
		saveUsers();
		currentUser = {
			username: newUser.username,
			role: newUser.role,
			nickname: newUser.nickname
		};
		saveSession(currentUser);
		saveLastCredentials(username, password);
		hideAuthOverlay();
		updateUserUI();
		render();
		document.getElementById("registerForm").reset();
		ensureWallpaperUrls().then(() => applyWallpaper());
		ensureBgMusicUrl().then(() => {
			updateBgPlayerUI();
			applyBgMusicAndPlay(bgMusic.wantPlay === true)
		});
	});

	document.getElementById("logoutBtn").addEventListener("click", () => {
		if (!confirm("确定退出登录吗？")) return;
		clearSession();
		currentUser = null;
		updateUserUI();
		viewRoot.innerHTML = "";
		showAuthOverlay();
	});

	let forgotUser = null;

	function forgotReset() {
		forgotUser = null;
		["forgotStep1", "forgotStep2", "forgotStep3"].forEach((id, i) => {
			document.getElementById(id).style.display = i === 0 ? "" : "none"
		});
		document.getElementById("forgotUsername").value = "";
		document.getElementById("forgotAnswer").value = "";
		document.getElementById("forgotNewPwd").value = "";
		document.getElementById("forgotNewPwd2").value = "";
		document.getElementById("forgotQuestionText").textContent = ""
	}
	document.getElementById("forgotNextBtn").addEventListener("click", () => {
		const username = document.getElementById("forgotUsername").value.trim();
		if (!username) {
			alert("请输入用户名");
			return
		}
		const user = users.find(u => u.username.toLowerCase() === username.toLowerCase());
		if (!user) {
			alert("用户不存在");
			return
		}
		if (!user.securityQuestion || !user.securityAnswer) {
			alert("该账号未设置密保问题，请联系管理员重置密码");
			return
		}
		forgotUser = user;
		document.getElementById("forgotQuestionText").textContent = user.securityQuestion;
		document.getElementById("forgotStep1").style.display = "none";
		document.getElementById("forgotStep2").style.display = "";
	});
	document.getElementById("forgotBackBtn1").addEventListener("click", () => {
		document.getElementById("forgotStep1").style.display = "";
		document.getElementById("forgotStep2").style.display = "none"
	});
	document.getElementById("forgotVerifyBtn").addEventListener("click", () => {
		if (!forgotUser) return;
		const answer = document.getElementById("forgotAnswer").value.trim().toLowerCase();
		if (answer !== String(forgotUser.securityAnswer).trim().toLowerCase()) {
			alert("密保答案不正确");
			return
		}
		document.getElementById("forgotStep2").style.display = "none";
		document.getElementById("forgotStep3").style.display = "";
	});
	document.getElementById("forgotSubmitBtn").addEventListener("click", () => {
		if (!forgotUser) return;
		const p1 = document.getElementById("forgotNewPwd").value,
			p2 = document.getElementById("forgotNewPwd2").value;
		const pwdErr = validatePassword(p1);
		if (pwdErr) {
			alert(pwdErr);
			return
		}
		if (p1 !== p2) {
			alert("两次密码不一致");
			return
		}
		forgotUser.password = p1;
		saveUsers();
		saveLastCredentials(forgotUser.username, p1);
		alert("密码已重置，请用新密码登录");
		const uname = forgotUser.username;
		forgotUser = null;
		setAuthMode("login");
		document.getElementById("loginUsername").value = uname;
		document.getElementById("loginPassword").value = "";
	});

	const pwdModalOverlay = document.getElementById("pwdModalOverlay");
	document.getElementById("changePwdBtn").addEventListener("click", () => {
		if (!currentUser) return;
		document.getElementById("pwdForm").reset();
		pwdModalOverlay.classList.add("open")
	});
	document.getElementById("pwdCancel").addEventListener("click", () => pwdModalOverlay.classList.remove("open"));
	pwdModalOverlay.addEventListener("click", e => {
		if (e.target === pwdModalOverlay) pwdModalOverlay.classList.remove("open")
	});
	document.getElementById("pwdForm").addEventListener("submit", e => {
		e.preventDefault();
		if (!currentUser) return;
		const cur = document.getElementById("pwdCurrent").value,
			p1 = document.getElementById("pwdNew").value,
			p2 = document.getElementById("pwdNew2").value;
		const user = users.find(u => u.username === currentUser.username);
		if (!user) {
			alert("账号异常，请重新登录");
			return
		}
		if (user.password !== cur) {
			alert("当前密码不正确");
			return
		}
		const pwdErr = validatePassword(p1);
		if (pwdErr) {
			alert(pwdErr);
			return
		}
		if (p1 !== p2) {
			alert("两次新密码不一致");
			return
		}
		if (p1 === cur) {
			alert("新密码不能与当前密码相同");
			return
		}
		user.password = p1;
		saveUsers();
		saveLastCredentials(user.username, p1);
		pwdModalOverlay.classList.remove("open");
		alert("密码修改成功");
	});

	function updateUserUI() {
		const badge = document.getElementById("userBadge"),
			addBtn = document.getElementById("btnAdd"),
			logoutBtn = document.getElementById("logoutBtn"),
			changePwdBtn = document.getElementById("changePwdBtn"),
			userAdminBtn = document.getElementById("userAdminBtn");
		const mpSettings = document.getElementById("mpSettings");
		if (!badge) return;
		if (!currentUser) {
			badge.textContent = "未登录";
			badge.classList.remove("owner");
			if (addBtn) addBtn.style.display = "none";
			if (logoutBtn) logoutBtn.style.display = "none";
			if (changePwdBtn) changePwdBtn.style.display = "none";
			if (userAdminBtn) userAdminBtn.style.display = "none";
			if (mpSettings) mpSettings.style.display = "none";
			return;
		}
		if (logoutBtn) logoutBtn.style.display = "";
		if (changePwdBtn) changePwdBtn.style.display = "";
		if (userAdminBtn) userAdminBtn.style.display = isAdmin() ? "" : "none";
		if (mpSettings) mpSettings.style.display = isAdmin() ? "" : "none";
		if (isAdmin()) {
			badge.textContent = "管理员 · " + currentUser.username;
			badge.classList.add("owner");
			if (addBtn) addBtn.style.display = ""
		} else {
			badge.textContent = "用户 · " + currentUser.username;
			badge.classList.remove("owner");
			if (addBtn) addBtn.style.display = "none"
		}
	}

	/* ============ 种子数据 ============ */
	const seedCharacters = [{
			id: "feixue",
			name: "绯雪",
			role: "main",
			tier: "T0.5",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "雪落无声之愿五件套",
			team: "绯琳千（绯雪+琳奈+千咲）",
			weapon: "专武灼霜必备",
			tags: ["冷凝主C", "太刀", "霜渐效应", "T0.5"],
			chainAnalysis: "2/3/6｜2链、3链、6链｜2链增倍率，3链霜渐更灵活，6链纯享大数字",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞常态攻击＞共鸣技能＞变奏技能"
		},
		{
			id: "aemeath",
			name: "爱弥斯",
			role: "main",
			tier: "T0",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "长路启航之星五件套",
			team: "爱琳莫（震谐队）/ 三火队",
			weapon: "专武优先，暴击暴伤词条",
			tags: ["热熔主C", "双形态", "震谐", "T0"],
			chainAnalysis: "2/3/6｜2链、3链、6链｜2链大幅优化循环，3链灵活，6链质变",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞共鸣技能＞常态攻击＞变奏技能"
		},
		{
			id: "cartethyia",
			name: "卡提希娅",
			role: "main",
			tier: "T0",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "愿戴荣光之旅五件套",
			team: "卡夏千 / 卡散千",
			weapon: "专武提升显著",
			tags: ["气动主C", "风蚀", "上限高", "T0"],
			chainAnalysis: "2/3/6｜2链、6链｜2链解放队友压力，3链单走，6链质变",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞常态攻击＞共鸣技能＞变奏技能"
		},
		{
			id: "lynne",
			name: "琳奈",
			role: "sub",
			tier: "T0",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "轻云出月五件套（通用）/ 逆光跃彩之约",
			team: "日月琳 / 爱琳莫 / 绯琳千",
			weapon: "专武优先，四星过渡",
			tags: ["泛用副C", "全增伤", "解放拐", "T0"],
			chainAnalysis: "0/2/6｜2链、6链｜0链可用，2链增伤更强，6链质变",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞共鸣技能＞常态攻击＞变奏技能"
		},
		{
			id: "shorekeeper",
			name: "守岸人",
			role: "support",
			tier: "T0",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "隐世回光五件套；毕业：生命50000+，共鸣效率230%+",
			team: "几乎适配所有队伍",
			weapon: "",
			tags: ["通用奶妈", "暴击加成", "T0"],
			chainAnalysis: "0/1/2/6｜0链完全可用，1链提升舒适度，2链增强辅助，6链上限",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣回路＞共鸣解放＞共鸣技能＞常态攻击＞变奏技能"
		},
		{
			id: "augusta",
			name: "奥古斯塔",
			role: "main",
			tier: "T0",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "对应属性套43311",
			team: "奥古斯塔+尤诺+琳奈（新日月队）",
			weapon: "专武 > 常驻五星",
			tags: ["日月队", "爆发主C", "T0"],
			chainAnalysis: "0/2/6｜2链、6链｜0链可用，2链提升明显，6链质变",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞常态攻击＞共鸣技能＞变奏技能"
		},
		{
			id: "iuno",
			name: "尤诺",
			role: "sub",
			tier: "T0",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "轻云出月 / 属性套",
			team: "奥古斯塔+尤诺+琳奈",
			weapon: "专武优先",
			tags: ["日月队", "谕女", "副C", "T0"],
			chainAnalysis: "0/2/6｜2链、6链｜0链可用，2链增伤，6链质变",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞共鸣技能＞常态攻击＞变奏技能"
		},
		{
			id: "phrolova",
			name: "弗洛洛",
			role: "main",
			tier: "T0",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "湮灭套43311",
			team: "弗洛洛+坎特蕾拉+守岸人",
			weapon: "专武优先，暴伤建议270%+",
			tags: ["暗队", "常青树", "大世界", "T0"],
			chainAnalysis: "2/6｜2链、6链｜2链性价比之王，6链质变",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞常态攻击＞共鸣技能＞变奏技能"
		},
		{
			id: "lily",
			name: "莉莉",
			role: "support",
			tier: "T0",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "辅助套；注意：能量需求260%+",
			team: "Unison队 / 通用辅助",
			weapon: "",
			tags: ["3.8新辅", "Unison", "T0"],
			chainAnalysis: "0/2/6｜0链或2链即可，6链质变",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣回路＞共鸣解放＞共鸣技能＞常态攻击＞变奏技能"
		},
		{
			id: "sigrika",
			name: "西格莉卡",
			role: "main",
			tier: "T0",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "听唤语义之愿",
			team: "气动队 / 海墟特化",
			weapon: "专武优先",
			tags: ["气动主C", "海墟真神", "T0"],
			chainAnalysis: "0/3/6｜3链、6链｜0链不建议，3链质变，6链完全体",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞常态攻击＞共鸣技能＞变奏技能"
		},
		{
			id: "qiuyuan",
			name: "秋原",
			role: "sub",
			tier: "T0",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "属性套 / 轻云",
			team: "Unison体系",
			weapon: "专武优先",
			tags: ["电系副C", "Unison", "T0"],
			chainAnalysis: "0/3/6｜3链、6链｜0链可用，3链质变，6链完全体",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞共鸣技能＞常态攻击＞变奏技能"
		},
		{
			id: "camellya",
			name: "椿",
			role: "main",
			tier: "T1",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "湮灭套43311",
			team: "椿散守 / 椿洛维",
			weapon: "专武优先",
			tags: ["近战大C", "旋转输出", "T1"],
			chainAnalysis: "0/6｜6链｜提升曲线偏后，建议直接6链",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞常态攻击＞共鸣技能＞变奏技能"
		},
		{
			id: "jinhsi",
			name: "今汐",
			role: "main",
			tier: "T1",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "浮星祛暗五件套",
			team: "今汐+折枝+维里奈",
			weapon: "专武毕业暴击65-80%",
			tags: ["衍射主C", "对单极强", "T1"],
			chainAnalysis: "0/6｜6链｜老角色提升曲线在6链，不建议中途补链",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞共鸣技能＞常态攻击＞变奏技能"
		},
		{
			id: "verina",
			name: "维里奈",
			role: "support",
			tier: "T1",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "隐世回光五件套；特点：延奏增伤 + 复活甲",
			team: "通用治疗位",
			weapon: "",
			tags: ["衍射奶妈", "增伤", "T1"],
			chainAnalysis: "0/1/2｜0链完全够用，1/2链提升舒适度",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣回路＞共鸣解放＞共鸣技能＞常态攻击＞变奏技能"
		},
		{
			id: "sanhua",
			name: "散华",
			role: "sub",
			tier: "T1",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "轻云出月五件套；六命全队加攻",
			team: "通用副C / 新手过渡",
			weapon: "",
			tags: ["四星战神", "冰系副C", "T1"],
			chainAnalysis: "0/6｜6链｜四星容易满链，6链全队加攻",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞共鸣技能＞常态攻击＞变奏技能"
		},
		{
			id: "zani",
			name: "赞妮",
			role: "main",
			tier: "T1",
			img: "",
			video: "",
			hasImg: false,
			hasVideo: false,
			echo: "命理崩毁之弦",
			team: "赞菲守 / 赞菲光",
			weapon: "专武优先",
			tags: ["光噪主C", "T1"],
			chainAnalysis: "0/2/6｜2链、6链｜0链可用，2链提升，6链质变",
			materials: "122金经验瓶｜46 Boss材料｜500w贝币｜346金密音筒",
			skillOrder: "共鸣解放＞共鸣回路＞常态攻击＞共鸣技能＞变奏技能"
		}
	];

	const seedEndgame = {
		tower: {
			name: "深塔",
			season: "2026.12 第1期",
			floors: ["1层 | 无冠者 | B | 常规杂兵+精英，注意打断", "2层 | 辉萤军势 | A | 雷属性抗性，建议带非雷队", "3层 | 朔雷之鳞 | A | 高机动，注意霸体",
				"4层 | 飞廉之猩 | S | 高难，推荐绯琳千/爱琳莫", "5层 | 无妄者 | S | 多阶段，注意终结技时机"
			]
		},
		sea: {
			name: "海墟",
			season: "2026.12",
			floors: ["A区 | 鸣钟之龟 | A | 注意水属性侵蚀", "B区 | 无常凶鹭 | S | 推荐气动队", "C区 | 朔雷之鳞 | A | 高机动，双C轮转",
				"D区 | 无冠者·强化 | S | 血量高，需要爆发期"
			]
		},
		matrix: {
			name: "矩阵",
			season: "2026.12",
			floors: ["节点1 | 无妄者 | S | 多阶段，长轴战斗", "节点2 | 飞廉之猩 | A | 注意打断", "节点3 | 辉萤军势 | A | 雷抗，注意配队",
				"节点4 | 无冠者·强化 | S | 全屏技，注意闪避", "节点5 | 朔雷之鳞·强化 | S | 速度极快，需要控制"
			]
		}
	};

	const seedEvents = [{
			id: "e1",
			name: "冬日庆典",
			period: "2026.12.01 - 2026.12.15",
			difficulty: "低",
			rewards: "星声×500、贝币×10万、金色密音筒×3",
			steps: "1. 完成主线第三章任意任务\n2. 组队推荐：绯琳千\n3. 每日挑战次数上限3次",
			notes: "累计登录额外获得限定头像框"
		},
		{
			id: "e2",
			name: "深塔挑战季",
			period: "2026.12.05 - 2026.12.25",
			difficulty: "中",
			rewards: "星声×800、金色声骸×2、Boss材料×20",
			steps: "1. 深塔每期挑战达到指定层数\n2. 推荐队伍：卡夏千 / 爱琳莫\n3. 可重复挑战刷新最高记录",
			notes: "结算按最高层数，注意保留通关配置"
		},
		{
			id: "e3",
			name: "海墟奇旅",
			period: "2026.12.10 - 2026.12.30",
			difficulty: "高",
			rewards: "星声×1000、限定称号、金色密音筒×5",
			steps: "1. 解锁海墟全部区域\n2. 推荐队伍：气动队 / 暗队\n3. 注意水属性侵蚀，备好净化",
			notes: "高难挑战，建议先拉满关键角色技能"
		}
	];

	let characters = [],
		endgameData = {},
		events = [];
	let roleFilter = "all",
		tierFilter = "all",
		searchQuery = "",
		currentView = "chars";
	const STORAGE_KEY = "wuwa_guide_characters_v1",
		ENDGAME_KEY = "wuwa_endgame_v1",
		EVENTS_KEY = "wuwa_events_v1";
	const BG_MUSIC_KEY = "wuwa_bgmusic_v1";
	const WALLPAPER_LIB_KEY = "wuwa_wallpaper_lib_v1";
	const IMAGE_LIB_KEY = "wuwa_image_lib_v1";

	/* ============ IndexedDB ============ */
	const DB_NAME = "wuwa_media_db",
		STORE = "media";
	let dbPromise = null;

	function openDB() {
		if (!dbPromise) {
			dbPromise = new Promise((resolve, reject) => {
				if (!window.indexedDB) {
					reject(new Error("当前浏览器不支持 IndexedDB"));
					return
				}
				const req = indexedDB.open(DB_NAME, 1);
				req.onupgradeneeded = () => {
					const db = req.result;
					if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
				};
				req.onsuccess = () => resolve(req.result);
				req.onerror = () => reject(req.error || new Error("IndexedDB 打开失败"));
			})
		}
		return dbPromise;
	}
	async function mediaSet(key, blob) {
		const db = await openDB();
		return new Promise((res, rej) => {
			const tx = db.transaction(STORE, "readwrite");
			tx.objectStore(STORE).put(blob, key);
			tx.oncomplete = () => res();
			tx.onerror = () => rej(tx.error)
		})
	}
	async function mediaGet(key) {
		const db = await openDB();
		return new Promise((res, rej) => {
			const tx = db.transaction(STORE, "readonly");
			const req = tx.objectStore(STORE).get(key);
			req.onsuccess = () => res(req.result);
			req.onerror = () => rej(req.error)
		})
	}
	async function mediaDel(key) {
		const db = await openDB();
		return new Promise((res, rej) => {
			const tx = db.transaction(STORE, "readwrite");
			tx.objectStore(STORE).delete(key);
			tx.oncomplete = () => res();
			tx.onerror = () => rej(tx.error)
		})
	}

	const urlCache = new Map();

	function invalidateMediaUrl(id, type) {
		const k = id + ":" + type;
		if (urlCache.has(k)) {
			try {
				URL.revokeObjectURL(urlCache.get(k))
			} catch (e) {}
			urlCache.delete(k)
		}
	}
	async function loadMediaUrl(id, type) {
		const k = id + ":" + type;
		if (urlCache.has(k)) return;
		try {
			const blob = await mediaGet(k);
			if (blob) urlCache.set(k, URL.createObjectURL(blob))
		} catch (e) {}
	}
	async function ensureMediaUrls(list) {
		const tasks = [];
		for (const c of list) {
			if (c.hasImg) tasks.push(loadMediaUrl(c.id, "img"));
			if (c.hasVideo) tasks.push(loadMediaUrl(c.id, "video"))
		}
		await Promise.all(tasks)
	}

	/* ============ 下载与预览工具 ============ */
	function triggerDownload(blob, filename) {
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename || 'download';
		document.body.appendChild(a);
		a.click();
		setTimeout(() => {
			try {
				document.body.removeChild(a)
			} catch (e) {}
			try {
				URL.revokeObjectURL(url)
			} catch (e) {}
		}, 400);
	}

	function sanitizeFilename(name) {
		return String(name || 'file').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'file';
	}

	function guessExt(url, mime) {
		if (mime) {
			const m = {
				'image/jpeg': 'jpg',
				'image/png': 'png',
				'image/webp': 'webp',
				'image/gif': 'gif',
				'image/svg+xml': 'svg',
				'image/bmp': 'bmp'
			};
			if (m[mime]) return m[mime]
		}
		if (url) {
			const mm = String(url).split('?')[0].match(/\.(jpg|jpeg|png|webp|gif|svg|bmp)$/i);
			if (mm) return mm[1].toLowerCase()
		}
		return 'png';
	}

	function colorToBlob(color) {
		return new Promise((resolve) => {
			try {
				const canvas = document.createElement('canvas');
				canvas.width = 1920;
				canvas.height = 1080;
				const ctx = canvas.getContext('2d');
				ctx.fillStyle = color || '#ffffff';
				ctx.fillRect(0, 0, canvas.width, canvas.height);
				canvas.toBlob((blob) => resolve(blob), 'image/png');
			} catch (e) {
				resolve(null)
			}
		});
	}
	async function fetchAsBlob(url) {
		try {
			const resp = await fetch(url, {
				mode: 'cors'
			});
			if (!resp.ok) throw new Error('bad');
			return await resp.blob();
		} catch (e) {
			return null;
		}
	}
	async function downloadWallpaperItem(it) {
		if (!it) return;
		if (it.hasFile) {
			try {
				const blob = await mediaGet('wallpaper:' + it.id);
				if (blob) {
					triggerDownload(blob, sanitizeFilename(it.name) + '.' + guessExt('', blob.type));
					return
				}
			} catch (e) {}
		}
		if (it.imgUrl) {
			const blob = await fetchAsBlob(it.imgUrl);
			if (blob) {
				triggerDownload(blob, sanitizeFilename(it.name) + '.' + guessExt(it.imgUrl, blob.type));
				return
			}
			const w = window.open(it.imgUrl, '_blank');
			if (!w) alert('下载被浏览器拦截，请允许弹窗，或右键图片另存为');
			return;
		}
		if (it.type === 'color') {
			const blob = await colorToBlob(it.color || '#ffffff');
			if (blob) {
				triggerDownload(blob, sanitizeFilename(it.name) + '.png');
				return
			}
		}
		alert('该壁纸没有可下载的内容');
	}
	async function downloadImageItem(it) {
		if (!it) return;
		if (it.hasFile) {
			try {
				const blob = await mediaGet('img:' + it.id);
				if (blob) {
					triggerDownload(blob, sanitizeFilename(it.name) + '.' + guessExt('', blob.type));
					return
				}
			} catch (e) {}
		}
		if (it.imgUrl) {
			const blob = await fetchAsBlob(it.imgUrl);
			if (blob) {
				triggerDownload(blob, sanitizeFilename(it.name) + '.' + guessExt(it.imgUrl, blob.type));
				return
			}
			const w = window.open(it.imgUrl, '_blank');
			if (!w) alert('下载被浏览器拦截，请允许弹窗，或右键图片另存为');
			return;
		}
		alert('该图片没有可下载的内容');
	}

	/* 预览弹窗 */
	const previewModalOverlay = document.getElementById("previewModalOverlay");
	const previewTitleEl = document.getElementById("previewTitle");
	const previewImgEl = document.getElementById("previewImg");
	const previewMetaEl = document.getElementById("previewMeta");
	const previewDownloadBtn = document.getElementById("previewDownload");
	let previewCurrent = null;

	function openPreview(opts) {
		previewCurrent = opts;
		previewTitleEl.textContent = opts.title || '预览';
		const body = previewModalOverlay.querySelector('.preview-body');
		if (opts.type === 'color') {
			previewImgEl.style.display = 'none';
			previewImgEl.removeAttribute('src');
			body.style.background = opts.color || '#ffffff';
		} else {
			body.style.background = 'rgba(220,232,240,.35)';
			previewImgEl.style.display = '';
			previewImgEl.src = opts.url || '';
			previewImgEl.alt = opts.title || '';
		}
		previewMetaEl.textContent = opts.meta || '';
		previewModalOverlay.classList.add('open');
	}

	function closePreview() {
		previewModalOverlay.classList.remove('open');
		previewCurrent = null;
	}
	document.getElementById("previewClose").addEventListener("click", closePreview);
	previewModalOverlay.addEventListener("click", e => {
		if (e.target === previewModalOverlay) closePreview()
	});
	document.addEventListener('keydown', e => {
		if (e.key === 'Escape' && previewModalOverlay.classList.contains('open')) closePreview()
	});
	previewDownloadBtn.addEventListener("click", async () => {
		if (!previewCurrent) return;
		if (previewCurrent.kind === 'wallpaper') {
			const it = wallpaperLib.items.find(x => x.id === previewCurrent.id);
			await downloadWallpaperItem(it);
		} else if (previewCurrent.kind === 'image') {
			const it = imageLib.items.find(x => x.id === previewCurrent.id);
			await downloadImageItem(it);
		}
	});

	/* ============ 数据存取 ============ */
	function migrateChar(c) {
		if (!c) return c;
		if (!c.echo && !c.team && c.desc) {
			const parts = String(c.desc).split(/[｜|]/).map(s => s.trim()).filter(Boolean);
			let echo = "",
				team = "",
				weapon = "";
			const rest = [];
			parts.forEach(p => {
				if (/^声骸[:：]/.test(p)) echo = p.replace(/^声骸[:：]\s*/, "");
				else if (/^配队[:：]/.test(p)) team = p.replace(/^配队[:：]\s*/, "");
				else if (/^武器[:：]/.test(p)) weapon = p.replace(/^武器[:：]\s*/, "");
				else rest.push(p)
			});
			if (!echo && !team && !weapon) echo = c.desc;
			else if (rest.length) echo = (echo ? echo + "；" : "") + rest.join("；");
			c.echo = echo;
			c.team = team;
			c.weapon = weapon;
			delete c.desc
		}
		if (typeof c.echo !== "string") c.echo = "";
		if (typeof c.team !== "string") c.team = "";
		if (typeof c.weapon !== "string") c.weapon = "";
		if (typeof c.img !== "string") c.img = "";
		if (typeof c.video !== "string") c.video = "";
		if (typeof c.hasImg !== "boolean") c.hasImg = false;
		if (typeof c.hasVideo !== "boolean") c.hasVideo = false;
		if (typeof c.chainAnalysis !== "string") c.chainAnalysis = "";
		if (typeof c.materials !== "string") c.materials = "";
		if (typeof c.skillOrder !== "string") c.skillOrder = "";
		return c;
	}

	function loadFromStorage() {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed) && parsed.length > 0) {
					characters = parsed.map(migrateChar);
					saveToStorage();
					return
				}
			}
		} catch (e) {}
		characters = seedCharacters.map(c => ({
			...c
		}));
		saveToStorage()
	}

	function saveToStorage() {
		try {
			localStorage.setItem(STORAGE_KEY, JSON.stringify(characters))
		} catch (e) {}
	}

	function loadEndgame() {
		try {
			const raw = localStorage.getItem(ENDGAME_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (parsed && typeof parsed === "object" && (parsed.tower || parsed.sea || parsed.matrix)) {
					endgameData = parsed;
					return
				}
			}
		} catch (e) {}
		endgameData = JSON.parse(JSON.stringify(seedEndgame));
		saveEndgame()
	}

	function saveEndgame() {
		try {
			localStorage.setItem(ENDGAME_KEY, JSON.stringify(endgameData))
		} catch (e) {}
	}

	function loadEvents() {
		try {
			const raw = localStorage.getItem(EVENTS_KEY);
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) {
					events = parsed;
					return
				}
			}
		} catch (e) {}
		events = JSON.parse(JSON.stringify(seedEvents));
		saveEvents()
	}

	function saveEvents() {
		try {
			localStorage.setItem(EVENTS_KEY, JSON.stringify(events))
		} catch (e) {}
	}

	function roleLabel(role) {
		return role === "main" ? "主C" : role === "sub" ? "副C" : "辅助"
	}

	function tierClass(tier) {
		const t = String(tier || "").toUpperCase();
		if (t === "T0") return "t0";
		if (t === "T0.5") return "t05";
		if (t === "T1") return "t1";
		if (t === "T2") return "t2";
		if (t === "T3") return "t3";
		if (t === "T4") return "t4";
		if (t === "T5") return "t5";
		return "t2"
	}

	function getFiltered() {
		return characters.filter(c => {
			if (roleFilter !== "all" && c.role !== roleFilter) return false;
			if (tierFilter !== "all") {
				const ct = String(c.tier || "").toUpperCase(),
					ft = String(tierFilter).toUpperCase();
				if (ct !== ft) return false
			}
			if (searchQuery) {
				const q = searchQuery.toLowerCase();
				const haystack = [c.name, roleLabel(c.role), c.echo, c.team, c.weapon, c.chainAnalysis, c
					.materials, c.skillOrder, (c.tags || []).join(" ")
				].join(" ").toLowerCase();
				if (!haystack.includes(q)) return false
			}
			return true;
		})
	}

	function escapeHtml(s) {
		return String(s).replace(/[&<>"']/g, m => ({
			'&': '&amp;',
			'<': '&lt;',
			'>': '&gt;',
			'"': '&quot;',
			"'": '&#39;'
		} [m]))
	}

	function escapeAttr(s) {
		return escapeHtml(s).replace(/`/g, "&#96;")
	}

	function formatSize(b) {
		if (b < 1024) return b + " B";
		if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
		if (b < 1024 * 1024 * 1024) return (b / 1024 / 1024).toFixed(1) + " MB";
		return (b / 1024 / 1024 / 1024).toFixed(2) + " GB"
	}

	const viewRoot = document.getElementById("viewRoot");

	function ownerActionsHtml(id) {
		if (!isAdmin()) return "";
		return `<div class="char-actions"><button type="button" class="edit-btn" data-id="${escapeAttr(id)}">编辑</button><button type="button" class="danger delete-btn" data-id="${escapeAttr(id)}">删除</button></div>`
	}

	let renderToken = 0;
	async function render() {
		if (!currentUser) return;
		const token = ++renderToken;
		if (["chars", "echoes", "teams", "videos", "chains", "materials"].includes(currentView)) {
			const list = getFiltered();
			await ensureMediaUrls(list);
			if (token !== renderToken) return;
			if (currentView === "chars") renderChars(list);
			else if (currentView === "echoes") renderEchoes(list);
			else if (currentView === "teams") renderTeams(list);
			else if (currentView === "videos") renderVideos(list);
			else if (currentView === "chains") renderChains(list);
			else if (currentView === "materials") renderMaterials(list);
		} else if (currentView === "endgame") {
			renderEndgame()
		} else if (currentView === "events") {
			renderEvents()
		} else if (currentView === "wallpaperlib") {
			await ensureWallpaperUrls();
			if (token !== renderToken) return;
			renderWallpaperLibView()
		} else if (currentView === "imagelib") {
			await ensureImageLibUrls();
			if (token !== renderToken) return;
			renderImageLibView()
		}
		bindCardEvents();
		bindEndgameEvents();
		bindEventEvents();
		bindLibEvents();
	}

	function getImgSrc(c) {
		if (c.hasImg) {
			const u = urlCache.get(c.id + ":img");
			if (u) return u
		}
		if (c.img) return c.img;
		return ""
	}

	function getVideoSrc(c) {
		if (c.hasVideo) {
			const u = urlCache.get(c.id + ":video");
			if (u) return u
		}
		if (c.video) return c.video;
		return ""
	}

	/* ============ 角色视图 ============ */
	function renderChars(list) {
		if (list.length === 0) {
			viewRoot.innerHTML =
				`<div class="char-grid"><div class="empty-state">没有匹配的角色。${isAdmin()?'试试调整搜索词或筛选条件，或者点击“添加角色”扩充图鉴。':'试试调整搜索词或筛选条件。'}</div></div>`;
			return
		}
		const html = list.map(c => {
			const imgSrc = getImgSrc(c),
				videoSrc = getVideoSrc(c);
			const imgHtml = imgSrc ?
				`<img src="${escapeAttr(imgSrc)}" alt="${escapeAttr(c.name)}" loading="lazy" onerror="this.style.display='none'; this.parentNode.querySelector('.placeholder')?.remove(); this.parentNode.insertAdjacentHTML('beforeend','<div class=\\'placeholder\\'>?</div>')">` :
				'<div class="placeholder">?</div>';
			const playBtn = videoSrc ?
				`<button type="button" class="play-btn" data-id="${escapeAttr(c.id)}" title="播放视频">▶</button>` :
				'';
			const tagsHtml = (c.tags || []).map(t => `<span>${escapeHtml(t)}</span>`).join("");
			const weaponVal = c.weapon ? escapeHtml(c.weapon) : "—";
			return `<article class="char-card" data-id="${escapeAttr(c.id)}"><div class="char-visual">${imgHtml}${playBtn}<span class="char-tier-badge ${tierClass(c.tier)}">${escapeHtml(c.tier||"—")}</span></div><div class="char-body"><div class="char-head"><span class="char-name">${escapeHtml(c.name)}</span><span class="char-role ${c.role}">${roleLabel(c.role)}</span></div><div class="char-meta"><div class="row"><span class="key">武器</span><span class="val ${c.weapon?'':'empty'}">${weaponVal}</span></div></div><div class="char-tags">${tagsHtml}</div>${ownerActionsHtml(c.id)}</div></article>`;
		}).join("");
		viewRoot.innerHTML = `<div class="char-grid">${html}</div>`;
	}

	function renderEchoes(list) {
		if (list.length === 0) {
			viewRoot.innerHTML = '<div class="info-grid"><div class="empty-state">没有匹配的声骸方案。</div></div>';
			return
		}
		const html = list.map(c => {
			const avatarSrc = getImgSrc(c);
			const avatar = avatarSrc ?
				`<img src="${escapeAttr(avatarSrc)}" alt="${escapeAttr(c.name)}" loading="lazy" onerror="this.style.display='none'; this.parentNode.textContent='${escapeAttr((c.name||"?").slice(0,1))}'">` :
				escapeHtml((c.name || "?").slice(0, 1));
			return `<article class="info-card" data-id="${escapeAttr(c.id)}"><div class="info-head"><div class="info-avatar">${avatar}</div><div class="info-title"><div class="name-row"><span class="char-name">${escapeHtml(c.name)}</span><span class="char-role ${c.role}">${roleLabel(c.role)}</span></div></div><span class="char-tier-badge ${tierClass(c.tier)}">${escapeHtml(c.tier||"—")}</span></div><div class="info-content"><div class="info-label">声骸方案</div><div class="info-text ${c.echo?'':'empty'}">${c.echo?escapeHtml(c.echo):"暂无声骸方案"}</div></div>${ownerActionsHtml(c.id)}</article>`;
		}).join("");
		viewRoot.innerHTML = `<div class="info-grid">${html}</div>`;
	}

	function renderTeams(list) {
		if (list.length === 0) {
			viewRoot.innerHTML = '<div class="info-grid"><div class="empty-state">没有匹配的配队方案。</div></div>';
			return
		}
		const html = list.map(c => {
			const avatarSrc = getImgSrc(c);
			const avatar = avatarSrc ?
				`<img src="${escapeAttr(avatarSrc)}" alt="${escapeAttr(c.name)}" loading="lazy">` :
				escapeHtml((c.name || "?").slice(0, 1));
			return `<article class="info-card" data-id="${escapeAttr(c.id)}"><div class="info-head"><div class="info-avatar">${avatar}</div><div class="info-title"><div class="name-row"><span class="char-name">${escapeHtml(c.name)}</span><span class="char-role ${c.role}">${roleLabel(c.role)}</span></div></div><span class="char-tier-badge ${tierClass(c.tier)}">${escapeHtml(c.tier||"—")}</span></div><div class="info-content"><div class="info-label team-label">配队方案</div><div class="info-text ${c.team?'':'empty'}">${c.team?escapeHtml(c.team):"暂无配队方案"}</div></div>${ownerActionsHtml(c.id)}</article>`;
		}).join("");
		viewRoot.innerHTML = `<div class="info-grid">${html}</div>`;
	}

	function renderVideos(list) {
		const withVideo = list.filter(c => getVideoSrc(c));
		const topBar =
			`<div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap;">${isAdmin()?'<button type="button" class="btn-add" id="addVideoBtn" style="display:inline-block">＋ 上传视频</button>':""}</div>`;
		if (withVideo.length === 0) {
			const hint = isAdmin() ? "点击上方「＋ 上传视频」，选择角色并上传本地视频或填写视频 URL 即可展示。" : "当前没有可展示的视频。管理员可在上方上传。";
			viewRoot.innerHTML =
				`${topBar}<div class="video-grid"><div class="empty-state">还没有可展示的视频。<br>${hint}</div></div>`;
			const addBtn = document.getElementById("addVideoBtn");
			if (addBtn) addBtn.addEventListener("click", openVideoUploadModal);
			return;
		}
		const html = withVideo.map(c => {
			const src = getVideoSrc(c);
			const sourceLabel = c.hasVideo ? "本地视频" : "外链视频";
			const sourceClass = c.hasVideo ? "" : "external";
			return `<article class="video-card" data-id="${escapeAttr(c.id)}"><div class="video-wrap"><video src="${escapeAttr(src)}" preload="metadata" playsinline muted></video><button type="button" class="video-play-overlay" data-id="${escapeAttr(c.id)}" title="播放视频"><span class="icon">▶</span></button><span class="char-tier-badge ${tierClass(c.tier)}">${escapeHtml(c.tier||"—")}</span></div><div class="video-info"><div class="video-head"><span class="char-name">${escapeHtml(c.name)}</span><span class="char-role ${c.role}">${roleLabel(c.role)}</span></div><div class="video-source ${sourceClass}">${sourceLabel}</div>${ownerActionsHtml(c.id)}</div></article>`;
		}).join("");
		viewRoot.innerHTML = `${topBar}<div class="video-grid">${html}</div>`;
		const addBtn = document.getElementById("addVideoBtn");
		if (addBtn) addBtn.addEventListener("click", openVideoUploadModal);
	}

	function renderChains(list) {
		if (list.length === 0) {
			viewRoot.innerHTML = '<div class="analysis-grid"><div class="empty-state">没有匹配的命座分析。</div></div>';
			return
		}
		const html = list.map(c => {
			const avatarSrc = getImgSrc(c);
			const avatar = avatarSrc ?
				`<img src="${escapeAttr(avatarSrc)}" alt="${escapeAttr(c.name)}" loading="lazy">` :
				escapeHtml((c.name || "?").slice(0, 1));
			let chainPills = "";
			if (c.chainAnalysis) {
				const parts = c.chainAnalysis.split("｜");
				chainPills =
					`<div class="chain-pills"><span class="chain-pill core">推荐 ${escapeHtml(parts[0]||"")}</span><span class="chain-pill good">核心 ${escapeHtml(parts[1]||"")}</span></div><div class="text">${escapeHtml(parts[2]||"")}</div>`
			} else {
				chainPills = `<div class="text muted">暂未填写命座分析。</div>`
			}
			return `<article class="analysis-card" data-id="${escapeAttr(c.id)}"><div class="analysis-head"><div class="info-avatar">${avatar}</div><div class="analysis-title"><div class="name-row"><span class="name">${escapeHtml(c.name)}</span><span class="char-role ${c.role}">${roleLabel(c.role)}</span></div></div><span class="char-tier-badge ${tierClass(c.tier)}">${escapeHtml(c.tier||"—")}</span></div><div class="analysis-block"><div class="label">命座 / 共鸣链分析</div>${chainPills}</div>${ownerActionsHtml(c.id)}</article>`;
		}).join("");
		viewRoot.innerHTML = `<div class="analysis-grid">${html}</div>`;
	}

	function renderMaterials(list) {
		if (list.length === 0) {
			viewRoot.innerHTML = '<div class="material-grid"><div class="empty-state">没有匹配的材料信息。</div></div>';
			return
		}
		const html = list.map(c => {
			const avatarSrc = getImgSrc(c);
			const avatar = avatarSrc ?
				`<img src="${escapeAttr(avatarSrc)}" alt="${escapeAttr(c.name)}" loading="lazy">` :
				escapeHtml((c.name || "?").slice(0, 1));
			let matHtml = "";
			if (c.materials) {
				const items = c.materials.split("｜").map(s => s.trim()).filter(Boolean);
				matHtml = items.map(it => {
					const idx = it.indexOf(" ");
					if (idx > -1)
						return `<div class="material-item"><span class="m-name">${escapeHtml(it.slice(0,idx))}</span><span class="m-val">${escapeHtml(it.slice(idx+1))}</span></div>`;
					return `<div class="material-item"><span class="m-val">${escapeHtml(it)}</span></div>`
				}).join("")
			} else {
				matHtml = '<div class="text muted">暂未填写升级材料。</div>'
			}
			const skillHtml = c.skillOrder ? `<div class="text">${escapeHtml(c.skillOrder)}</div>` :
				'<div class="text muted">暂未填写技能升级推荐。</div>';
			return `<article class="material-card" data-id="${escapeAttr(c.id)}"><div class="material-head"><div class="info-avatar">${avatar}</div><div class="material-title"><div class="name-row"><span class="name">${escapeHtml(c.name)}</span><span class="char-role ${c.role}">${roleLabel(c.role)}</span></div></div><span class="char-tier-badge ${tierClass(c.tier)}">${escapeHtml(c.tier||"—")}</span></div><div class="material-block"><div class="label">升级材料（满级满技能参考）</div><div class="material-list">${matHtml}</div></div><div class="material-block"><div class="label gold">技能升级优先级</div>${skillHtml}</div>${ownerActionsHtml(c.id)}</article>`;
		}).join("");
		viewRoot.innerHTML = `<div class="material-grid">${html}</div>`;
	}

	/* ============ 深塔/海墟/矩阵 ============ */
	function parseFloors(lines) {
		if (!Array.isArray(lines)) lines = [];
		return lines.map(l => {
			const parts = String(l).split("|").map(s => s.trim());
			return {
				floor: parts[0] || "—",
				boss: parts[1] || "—",
				diff: (parts[2] || "B").toUpperCase(),
				notes: parts[3] || ""
			}
		})
	}

	function diffCls(d) {
		const dd = String(d || "").toUpperCase();
		if (dd === "S") return "s";
		if (dd === "A") return "a";
		if (dd === "B") return "b";
		return "c"
	}

	function renderEndgame() {
		const keys = ["tower", "sea", "matrix"];
		const html = keys.map(k => {
			const data = endgameData[k] || {
				name: k,
				season: "",
				floors: []
			};
			const floors = parseFloors(data.floors);
			const floorsHtml = floors.map(f =>
				`<div class="floor-item"><div class="floor-head"><span class="floor-name">${escapeHtml(f.floor)}</span><span class="diff-badge ${diffCls(f.diff)}">${escapeHtml(f.diff)}</span></div><div class="floor-boss"><span class="boss-icon">◆</span>${escapeHtml(f.boss)}</div>${f.notes?`<div class="floor-notes">${escapeHtml(f.notes)}</div>`:""}</div>`
			).join("") || '<div class="floor-notes">暂未填写楼层信息</div>';
			const ownerBtn = isAdmin() ?
				`<div class="char-actions"><button type="button" class="edit-endgame-btn" data-key="${k}">编辑本期内容</button></div>` :
				"";
			return `<article class="endgame-card" data-key="${k}"><div class="endgame-head"><div class="endgame-title"><div class="name">${escapeHtml(data.name||k)}</div><div class="season">${escapeHtml(data.season||"")}</div></div></div><div class="floor-list">${floorsHtml}</div>${ownerBtn}</article>`;
		}).join("");
		viewRoot.innerHTML = `<div class="endgame-grid">${html}</div>`;
	}

	function bindEndgameEvents() {
		if (currentView !== "endgame" || !isAdmin()) return;
		viewRoot.querySelectorAll(".edit-endgame-btn").forEach(btn => {
			btn.addEventListener("click", () => openEndgameModal(btn.dataset.key))
		})
	}
	const endgameModalOverlay = document.getElementById("endgameModalOverlay");

	function openEndgameModal(key) {
		if (!isAdmin()) return;
		const data = endgameData[key] || {
			name: key,
			season: "",
			floors: []
		};
		document.getElementById("endgameModalTitle").textContent = "编辑 " + (data.name || key);
		document.getElementById("egKey").value = key;
		document.getElementById("egName").value = data.name || "";
		document.getElementById("egSeason").value = data.season || "";
		document.getElementById("egFloors").value = (data.floors || []).join("\n");
		endgameModalOverlay.classList.add("open");
	}
	document.getElementById("egCancel").addEventListener("click", () => endgameModalOverlay.classList.remove(
		"open"));
	endgameModalOverlay.addEventListener("click", e => {
		if (e.target === endgameModalOverlay) endgameModalOverlay.classList.remove("open")
	});
	document.getElementById("endgameForm").addEventListener("submit", e => {
		e.preventDefault();
		if (!isAdmin()) return;
		const key = document.getElementById("egKey").value,
			name = document.getElementById("egName").value.trim() || key,
			season = document.getElementById("egSeason").value.trim();
		const lines = document.getElementById("egFloors").value.split("\n").map(s => s.trim()).filter(
			Boolean);
		if (!endgameData[key]) endgameData[key] = {};
		endgameData[key].name = name;
		endgameData[key].season = season;
		endgameData[key].floors = lines;
		saveEndgame();
		endgameModalOverlay.classList.remove("open");
		render();
	});

	/* ============ 活动 ============ */
	function renderEvents() {
		const q = searchQuery.toLowerCase();
		const list = events.filter(ev => {
			if (!q) return true;
			return [ev.name, ev.period, ev.difficulty, ev.rewards, ev.steps, ev.notes].join(" ")
				.toLowerCase().includes(q)
		});
		if (list.length === 0) {
			viewRoot.innerHTML =
				`<div class="event-grid"><div class="empty-state">没有匹配的活动。${isAdmin()?'点击下方按钮添加活动。':""}${isAdmin()?'<br><button type="button" class="empty-action" id="addEventEmptyBtn">＋ 添加活动</button>':""}</div></div>`;
			const addBtn = document.getElementById("addEventEmptyBtn");
			if (addBtn) addBtn.addEventListener("click", () => openEventModal(null));
			return
		}
		const html = list.map(ev =>
			`<article class="event-card" data-id="${escapeAttr(ev.id)}"><div class="event-head"><div class="event-title-wrap"><div class="event-name">${escapeHtml(ev.name||"未命名活动")}</div><div class="event-period">${escapeHtml(ev.period||"")}</div></div><span class="diff-badge ${diffCls(ev.difficulty==="高"?"S":ev.difficulty==="中"?"A":"B")}">${escapeHtml(ev.difficulty||"中")}</span></div>${ev.rewards?`<div class="event-block"><div class="label gold">奖励</div><div class="text">${escapeHtml(ev.rewards)}</div></div>`:""}${ev.steps?`<div class="event-block"><div class="label">攻略步骤</div><div class="text">${escapeHtml(ev.steps)}</div></div>`:""}${ev.notes?`<div class="event-block"><div class="label">注意事项</div><div class="text muted">${escapeHtml(ev.notes)}</div></div>`:""}${isAdmin()?`<div class="char-actions"><button type="button" class="edit-event-btn" data-id="${escapeAttr(ev.id)}">编辑</button><button type="button" class="danger delete-event-btn" data-id="${escapeAttr(ev.id)}">删除</button></div>`:""}</article>`
		).join("");
		viewRoot.innerHTML =
			`<div style="display:flex;justify-content:flex-end;margin-top:14px;">${isAdmin()?'<button type="button" class="btn-add" id="addEventBtn" style="display:inline-block">＋ 添加活动</button>':""}</div><div class="event-grid">${html}</div>`;
		if (isAdmin()) {
			const addBtn = document.getElementById("addEventBtn");
			if (addBtn) addBtn.addEventListener("click", () => openEventModal(null))
		}
	}

	function bindEventEvents() {
		if (currentView !== "events") return;
		if (isAdmin()) {
			viewRoot.querySelectorAll(".edit-event-btn").forEach(btn => {
				btn.addEventListener("click", () => openEventModal(btn.dataset.id))
			});
			viewRoot.querySelectorAll(".delete-event-btn").forEach(btn => {
				btn.addEventListener("click", () => {
					if (!confirm("确定删除这个活动吗？")) return;
					events = events.filter(e => e.id !== btn.dataset.id);
					saveEvents();
					render()
				})
			})
		}
	}
	const eventModalOverlay = document.getElementById("eventModalOverlay");

	function openEventModal(editId) {
		if (!isAdmin()) {
			alert("仅管理员可以编辑");
			return
		}
		const isEdit = !!editId;
		document.getElementById("eventModalTitle").textContent = isEdit ? "编辑活动" : "添加活动";
		document.getElementById("evId").value = isEdit ? editId : "";
		if (isEdit) {
			const ev = events.find(x => x.id === editId);
			if (!ev) return;
			document.getElementById("evName").value = ev.name || "";
			document.getElementById("evPeriod").value = ev.period || "";
			document.getElementById("evDifficulty").value = ev.difficulty || "中";
			document.getElementById("evRewards").value = ev.rewards || "";
			document.getElementById("evSteps").value = ev.steps || "";
			document.getElementById("evNotes").value = ev.notes || ""
		} else {
			document.getElementById("eventForm").reset();
			document.getElementById("evDifficulty").value = "中"
		}
		eventModalOverlay.classList.add("open");
	}
	document.getElementById("evCancel").addEventListener("click", () => eventModalOverlay.classList.remove("open"));
	eventModalOverlay.addEventListener("click", e => {
		if (e.target === eventModalOverlay) eventModalOverlay.classList.remove("open")
	});
	document.getElementById("eventForm").addEventListener("submit", e => {
		e.preventDefault();
		if (!isAdmin()) return;
		const name = document.getElementById("evName").value.trim();
		if (!name) return;
		const editId = document.getElementById("evId").value;
		const payload = {
			name,
			period: document.getElementById("evPeriod").value.trim(),
			difficulty: document.getElementById("evDifficulty").value,
			rewards: document.getElementById("evRewards").value.trim(),
			steps: document.getElementById("evSteps").value.trim(),
			notes: document.getElementById("evNotes").value.trim()
		};
		if (editId) {
			const idx = events.findIndex(x => x.id === editId);
			if (idx > -1) events[idx] = {
				...events[idx],
				...payload
			}
		} else {
			events.push({
				id: "ev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
				...payload
			})
		}
		saveEvents();
		eventModalOverlay.classList.remove("open");
		render();
	});

	/* ============ 视频上传 ============ */
	const videoUploadModalOverlay = document.getElementById("videoUploadModalOverlay");
	let pendingVideoUploadFile = null,
		removeVideoUpload = false;

	function openVideoUploadModal() {
		if (!isAdmin()) {
			alert("仅管理员可以上传视频");
			return
		}
		pendingVideoUploadFile = null;
		removeVideoUpload = false;
		document.getElementById("videoUploadForm").reset();
		document.getElementById("vuFileHint").textContent = "未选择文件";
		const sel = document.getElementById("vuChar");
		const options = ['<option value="">请选择角色</option>'];
		characters.forEach(c => {
			const has = (c.hasVideo || c.video) ? "（已有视频）" : "";
			options.push(`<option value="${escapeAttr(c.id)}">${escapeHtml(c.name)}${has}</option>`)
		});
		sel.innerHTML = options.join("");
		videoUploadModalOverlay.classList.add("open");
	}
	document.getElementById("vuCancel").addEventListener("click", () => videoUploadModalOverlay.classList.remove(
		"open"));
	videoUploadModalOverlay.addEventListener("click", e => {
		if (e.target === videoUploadModalOverlay) videoUploadModalOverlay.classList.remove("open")
	});
	document.getElementById("vuFile").addEventListener("change", () => {
		const file = document.getElementById("vuFile").files[0];
		if (file) {
			pendingVideoUploadFile = file;
			removeVideoUpload = false;
			document.getElementById("vuFileHint").textContent = "已选择：" + file.name + "（" + formatSize(file
				.size) + "）"
		} else {
			pendingVideoUploadFile = null;
			document.getElementById("vuFileHint").textContent = "未选择文件"
		}
	});
	document.getElementById("vuClearFile").addEventListener("click", () => {
		pendingVideoUploadFile = null;
		document.getElementById("vuFile").value = "";
		removeVideoUpload = true;
		document.getElementById("vuFileHint").textContent = "已标记清除（保存后生效）"
	});
	document.getElementById("videoUploadForm").addEventListener("submit", async e => {
		e.preventDefault();
		if (!isAdmin()) {
			alert("仅管理员可以上传视频");
			return
		}
		const charId = document.getElementById("vuChar").value;
		if (!charId) {
			alert("请选择角色");
			return
		}
		const url = document.getElementById("vuUrl").value.trim();
		if (!pendingVideoUploadFile && !url) {
			alert("请上传本地视频或填写视频 URL");
			return
		}
		const c = characters.find(x => x.id === charId);
		if (!c) {
			alert("角色不存在");
			return
		}
		try {
			if (pendingVideoUploadFile) {
				await mediaSet(charId + ":video", pendingVideoUploadFile);
				c.hasVideo = true;
				invalidateMediaUrl(charId, "video");
				c.video = url
			} else if (removeVideoUpload && c.hasVideo) {
				await mediaDel(charId + ":video");
				c.hasVideo = false;
				invalidateMediaUrl(charId, "video");
				c.video = url
			} else {
				c.video = url
			}
			saveToStorage();
			videoUploadModalOverlay.classList.remove("open");
			render();
		} catch (err) {
			alert("视频保存失败：" + (err && err.message ? err.message : "请检查存储"))
		}
	});

	/* ============ 背景音乐 ============ */
	let bgMusic = {
		name: "For Ya",
		src: "",
		hasFile: false,
		volume: 0.6,
		loop: true,
		wantPlay: false
	};
	let bgMusicBlobUrl = null;

	function loadBgMusic() {
		try {
			const raw = localStorage.getItem(BG_MUSIC_KEY);
			if (raw) {
				const p = JSON.parse(raw);
				bgMusic = {
					name: p.name || "For Ya",
					src: p.src || "",
					hasFile: !!p.hasFile,
					volume: typeof p.volume === "number" ? p.volume : 0.6,
					loop: typeof p.loop === "boolean" ? p.loop : true,
					wantPlay: !!p.wantPlay
				};
				return
			}
		} catch (e) {}
		bgMusic = {
			name: "For Ya",
			src: "",
			hasFile: false,
			volume: 0.6,
			loop: true,
			wantPlay: false
		};
	}

	function saveBgMusic() {
		try {
			localStorage.setItem(BG_MUSIC_KEY, JSON.stringify(bgMusic))
		} catch (e) {}
	}

	async function ensureBgMusicUrl() {
		if (bgMusic.hasFile) {
			try {
				const blob = await mediaGet("bgmusic:file");
				if (blob) {
					if (bgMusicBlobUrl) {
						try {
							URL.revokeObjectURL(bgMusicBlobUrl)
						} catch (e) {}
					}
					bgMusicBlobUrl = URL.createObjectURL(blob);
				}
			} catch (e) {}
		}
	}

	function getBgMusicSrc() {
		if (bgMusic.hasFile && bgMusicBlobUrl) return bgMusicBlobUrl;
		return bgMusic.src || ""
	}

	function updateBgPlayerUI() {
		const player = document.getElementById("miniPlayer");
		const src = getBgMusicSrc();
		player.style.display = "flex";
		document.getElementById("mpTitle").textContent = "背景音乐 · " + (bgMusic.name || "For Ya");
		const audio = document.getElementById("globalAudio");
		document.getElementById("mpToggle").textContent = audio.paused ? "▶" : "⏸";
		document.getElementById("mpLoop").textContent = bgMusic.loop ? "🔁" : "➡";
		document.getElementById("mpVolume").value = Math.round(bgMusic.volume * 100);
		const mpSettings = document.getElementById("mpSettings");
		if (mpSettings) mpSettings.style.display = isAdmin() ? "" : "none";
		if (!src) {
			document.getElementById("mpTime").textContent = "未设置音频";
			document.getElementById("mpProgress").value = 0
		}
	}
	async function applyBgMusicAndPlay(autoplay) {
		const audio = document.getElementById("globalAudio");
		const src = getBgMusicSrc();
		audio.loop = bgMusic.loop;
		audio.volume = bgMusic.volume;
		if (!src) {
			audio.pause();
			audio.removeAttribute("src");
			audio.load();
			updateBgPlayerUI();
			return
		}
		audio.src = src;
		audio.load();
		if (autoplay) {
			try {
				await audio.play()
			} catch (e) {}
		}
		updateBgPlayerUI();
	}
	async function toggleBgMusic() {
		const audio = document.getElementById("globalAudio");
		const src = getBgMusicSrc();
		if (!src) {
			if (isAdmin()) openBgMusicSettings();
			else alert("背景音乐尚未配置，请联系管理员设置");
			return
		}
		if (audio.paused) {
			try {
				await audio.play();
				bgMusic.wantPlay = true;
				saveBgMusic()
			} catch (e) {
				alert("播放失败，请检查音频链接或文件")
			}
		} else {
			audio.pause();
			bgMusic.wantPlay = false;
			saveBgMusic()
		}
		updateBgPlayerUI();
	}

	function fmtTime(s) {
		if (!isFinite(s) || s < 0) s = 0;
		const m = Math.floor(s / 60),
			ss = Math.floor(s % 60);
		return String(m).padStart(2, "0") + ":" + String(ss).padStart(2, "0")
	}

	const globalAudio = document.getElementById("globalAudio");
	globalAudio.addEventListener("timeupdate", () => {
		const src = getBgMusicSrc();
		if (!src) return;
		const dur = globalAudio.duration,
			cur = globalAudio.currentTime;
		document.getElementById("mpTime").textContent = fmtTime(cur) + " / " + fmtTime(dur);
		if (isFinite(dur) && dur > 0) document.getElementById("mpProgress").value = (cur / dur) * 100;
	});
	globalAudio.addEventListener("loadedmetadata", () => {
		document.getElementById("mpTime").textContent = fmtTime(globalAudio.currentTime) + " / " + fmtTime(
			globalAudio.duration)
	});
	globalAudio.addEventListener("pause", () => {
		updateBgPlayerUI()
	});
	globalAudio.addEventListener("play", () => {
		updateBgPlayerUI()
	});
	globalAudio.addEventListener("ended", () => {
		if (bgMusic.loop) {
			globalAudio.currentTime = 0;
			globalAudio.play().catch(() => {})
		} else updateBgPlayerUI()
	});

	document.getElementById("mpToggle").addEventListener("click", toggleBgMusic);
	document.getElementById("mpLoop").addEventListener("click", () => {
		bgMusic.loop = !bgMusic.loop;
		saveBgMusic();
		globalAudio.loop = bgMusic.loop;
		updateBgPlayerUI()
	});
	document.getElementById("mpVolume").addEventListener("input", e => {
		bgMusic.volume = Number(e.target.value) / 100;
		globalAudio.volume = bgMusic.volume;
		saveBgMusic()
	});
	document.getElementById("mpProgress").addEventListener("input", e => {
		const src = getBgMusicSrc();
		if (!src) return;
		const dur = globalAudio.duration;
		if (isFinite(dur) && dur > 0) globalAudio.currentTime = (Number(e.target.value) / 100) * dur;
	});
	document.getElementById("mpSettings").addEventListener("click", openBgMusicSettings);

	const bgMusicModalOverlay = document.getElementById("bgMusicModalOverlay");
	let pendingBgFile = null,
		removeBgFile = false;

	function openBgMusicSettings() {
		if (!isAdmin()) {
			alert("仅管理员可以更改背景音乐设置");
			return
		}
		pendingBgFile = null;
		removeBgFile = false;
		document.getElementById("bgMusicForm").reset();
		document.getElementById("bgName").value = bgMusic.name || "For Ya";
		document.getElementById("bgUrl").value = bgMusic.src || "";
		document.getElementById("bgFileHint").textContent = bgMusic.hasFile ? "已有本地音频（可重新选择覆盖）" : "未选择文件";
		document.getElementById("bgVolumeSet").value = Math.round(bgMusic.volume * 100);
		document.getElementById("bgLoopSet").checked = !!bgMusic.loop;
		bgMusicModalOverlay.classList.add("open");
	}
	document.getElementById("bgCancel").addEventListener("click", () => bgMusicModalOverlay.classList.remove(
		"open"));
	bgMusicModalOverlay.addEventListener("click", e => {
		if (e.target === bgMusicModalOverlay) bgMusicModalOverlay.classList.remove("open")
	});
	document.getElementById("bgFile").addEventListener("change", () => {
		const file = document.getElementById("bgFile").files[0];
		if (file) {
			pendingBgFile = file;
			removeBgFile = false;
			document.getElementById("bgFileHint").textContent = "已选择：" + file.name + "（" + formatSize(file
				.size) + "）"
		} else {
			pendingBgFile = null;
			document.getElementById("bgFileHint").textContent = "未选择文件"
		}
	});
	document.getElementById("bgClearFile").addEventListener("click", () => {
		pendingBgFile = null;
		document.getElementById("bgFile").value = "";
		removeBgFile = true;
		document.getElementById("bgFileHint").textContent = "已标记清除（保存后生效）"
	});
	document.getElementById("bgMusicForm").addEventListener("submit", async e => {
		e.preventDefault();
		if (!isAdmin()) {
			alert("仅管理员可以更改背景音乐设置");
			return
		}
		const name = document.getElementById("bgName").value.trim() || "For Ya";
		const url = document.getElementById("bgUrl").value.trim();
		const volume = Number(document.getElementById("bgVolumeSet").value) / 100;
		const loop = document.getElementById("bgLoopSet").checked;
		let hasFile = bgMusic.hasFile;
		try {
			if (pendingBgFile) {
				await mediaSet("bgmusic:file", pendingBgFile);
				hasFile = true;
				if (bgMusicBlobUrl) {
					try {
						URL.revokeObjectURL(bgMusicBlobUrl)
					} catch (e) {}
					bgMusicBlobUrl = null
				}
				pendingBgFile = null
			} else if (removeBgFile && hasFile) {
				try {
					await mediaDel("bgmusic:file")
				} catch (e) {}
				hasFile = false;
				removeBgFile = false;
				if (bgMusicBlobUrl) {
					try {
						URL.revokeObjectURL(bgMusicBlobUrl)
					} catch (e) {}
					bgMusicBlobUrl = null
				}
			}
		} catch (err) {
			alert("音频保存失败：" + (err && err.message ? err.message : "请检查浏览器存储"));
			return
		}
		bgMusic = {
			name,
			src: url,
			hasFile,
			volume,
			loop,
			wantPlay: true
		};
		saveBgMusic();
		await ensureBgMusicUrl();
		await applyBgMusicAndPlay(true);
		bgMusicModalOverlay.classList.remove("open");
		alert("背景音乐设置已保存，所有用户刷新或重新登录后都会继续播放");
	});

	/* ============ 壁纸库 ============ */
	let wallpaperLib = {
		items: [],
		activeId: null
	};
	const PRESET_COLORS = ["#ffffff", "#f2f6f9", "#e8f1f7", "#eaf5ef", "#f7efe8", "#f4eef7", "#fdf6e3", "#eef3f6"];
	let pendingWallpaperFile = null,
		pendingWallpaperColor = "#ffffff";

	function loadWallpaperLib() {
		try {
			const raw = localStorage.getItem(WALLPAPER_LIB_KEY);
			if (raw) {
				const p = JSON.parse(raw);
				wallpaperLib = {
					items: Array.isArray(p.items) ? p.items : [],
					activeId: p.activeId || null
				};
				return
			}
		} catch (e) {}
		wallpaperLib = {
			items: [],
			activeId: null
		}
	}

	function saveWallpaperLib() {
		try {
			localStorage.setItem(WALLPAPER_LIB_KEY, JSON.stringify(wallpaperLib))
		} catch (e) {}
	}
	async function ensureWallpaperUrls() {
		const tasks = [];
		wallpaperLib.items.forEach(it => {
			if (it.hasFile) {
				const k = "wallpaper:" + it.id;
				if (!urlCache.has(k)) {
					tasks.push(mediaGet(k).then(b => {
						if (b) urlCache.set(k, URL.createObjectURL(b))
					}).catch(() => {}))
				}
			}
		});
		await Promise.all(tasks)
	}

	async function applyWallpaper() {
		const layer = document.getElementById("bgWallpaper");
		if (!layer) return;
		const it = wallpaperLib.items.find(x => x.id === wallpaperLib.activeId);
		if (!it) {
			layer.style.display = "none";
			layer.style.backgroundImage = "";
			document.body.classList.remove("has-bg");
			document.documentElement.style.background = "#ffffff";
			return
		}
		if (it.type === "color") {
			layer.style.display = "none";
			layer.style.backgroundImage = "";
			document.body.classList.remove("has-bg");
			document.documentElement.style.background = it.color || "#ffffff";
			return
		}
		let url = it.imgUrl || "";
		if (it.hasFile) {
			const u = urlCache.get("wallpaper:" + it.id);
			if (u) url = u
		}
		if (url) {
			layer.style.display = "";
			layer.style.backgroundImage = `url("${url}")`;
			layer.style.filter = `blur(${it.blur||0}px) brightness(${1-(it.dim||0)/100})`;
			document.body.classList.add("has-bg");
			document.documentElement.style.background = "#ffffff"
		} else {
			layer.style.display = "none";
			layer.style.backgroundImage = "";
			document.body.classList.remove("has-bg")
		}
	}

	async function applyWallpaperFromLib(id) {
		const target = wallpaperLib.items.find(x => x.id === id);
		if (!target) return;
		wallpaperLib.activeId = id;
		saveWallpaperLib();
		await ensureWallpaperUrls();
		await applyWallpaper();
		render();
	}

	async function unapplyWallpaper() {
		wallpaperLib.activeId = null;
		saveWallpaperLib();
		await applyWallpaper();
		render();
	}

	function openWallpaperPreview(id) {
		const it = wallpaperLib.items.find(x => x.id === id);
		if (!it) return;
		if (it.type === 'color') {
			openPreview({
				kind: 'wallpaper',
				id: it.id,
				type: 'color',
				color: it.color || '#ffffff',
				title: it.name || '纯色壁纸',
				meta: '类型：纯色 · 可下载为 1920×1080 PNG'
			});
		} else {
			let url = it.imgUrl || '';
			if (it.hasFile) {
				const u = urlCache.get('wallpaper:' + it.id);
				if (u) url = u
			}
			openPreview({
				kind: 'wallpaper',
				id: it.id,
				type: 'image',
				url,
				title: it.name || '壁纸',
				meta: (it.hasFile ? '本地图片' : '外链图片') + (it.blur ? ' · 模糊 ' + it.blur + 'px' : '') + (it
					.dim ? ' · 暗化 ' + it.dim + '%' : '')
			});
		}
	}

	function renderWallpaperLibView() {
		const items = wallpaperLib.items;
		const topBar =
			`<div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap;"><button type="button" class="btn-add" id="addWallpaperBtn" style="display:inline-block">＋ 添加壁纸</button></div>`;
		if (items.length === 0) {
			viewRoot.innerHTML =
				`${topBar}<div class="lib-grid"><div class="empty-state">壁纸库还没有壁纸。<br>点击上方「＋ 添加壁纸」，支持纯色、图片 URL 与本地图片。</div></div>`;
			const addBtn = document.getElementById("addWallpaperBtn");
			if (addBtn) addBtn.addEventListener("click", openWallpaperAddModal);
			return
		}
		const html = items.map(it => {
			const active = it.id === wallpaperLib.activeId;
			let thumbInner = "";
			if (it.type === "color") {
				thumbInner = `<span class="lib-tag">纯色</span>`
			} else {
				let url = it.imgUrl || "";
				if (it.hasFile) {
					const u = urlCache.get("wallpaper:" + it.id);
					if (u) url = u
				}
				thumbInner =
					`<img src="${escapeAttr(url)}" alt="${escapeAttr(it.name||"")}" loading="lazy" onerror="this.style.display='none'"><span class="lib-tag">图片</span>`
			}
			const thumbStyle = it.type === "color" ? `style="background:${escapeAttr(it.color||"#fff")};"` :
				"";
			const actionBtns = active ?
				`<button type="button" class="danger wunapply-btn" data-wid="${escapeAttr(it.id)}">取消应用</button>` :
				`<button type="button" class="primary wapply-btn" data-wid="${escapeAttr(it.id)}">应用</button>`;
			return `<article class="lib-card ${active?"active-wall":""}" data-wid="${escapeAttr(it.id)}">
<div class="lib-thumb" data-wid="${escapeAttr(it.id)}" ${thumbStyle}>${thumbInner}</div>
<div class="lib-body"><div class="lib-name">${escapeHtml(it.name||"未命名壁纸")}</div><div class="lib-meta">${active?"当前使用中 · 点击缩略图查看":"点击缩略图查看 / 可应用为背景"}</div>
<div class="lib-actions">${actionBtns}<button type="button" class="wdownload-btn" data-wid="${escapeAttr(it.id)}">下载</button><button type="button" class="danger wdel-btn" data-wid="${escapeAttr(it.id)}">删除</button></div></div></article>`;
		}).join("");
		viewRoot.innerHTML = `${topBar}<div class="lib-grid">${html}</div>`;
		const addBtn = document.getElementById("addWallpaperBtn");
		if (addBtn) addBtn.addEventListener("click", openWallpaperAddModal);
	}

	function renderColorSwatches() {
		const box = document.getElementById("colorSwatches");
		if (!box) return;
		box.innerHTML = PRESET_COLORS.map(c =>
			`<span class="color-swatch ${c===pendingWallpaperColor?"active":""}" data-color="${c}" style="background:${c};" title="${c}"></span>`
		).join("");
		box.querySelectorAll(".color-swatch").forEach(el => {
			el.addEventListener("click", () => {
				pendingWallpaperColor = el.dataset.color;
				renderColorSwatches()
			})
		});
	}

	const wallpaperAddModalOverlay = document.getElementById("wallpaperAddModalOverlay");

	function openWallpaperAddModal() {
		pendingWallpaperFile = null;
		pendingWallpaperColor = "#ffffff";
		document.getElementById("wallpaperAddForm").reset();
		document.getElementById("wpFileHint").textContent = "未选择文件";
		document.getElementById("wpBlur").value = 0;
		document.getElementById("wpDim").value = 0;
		document.getElementById("wpBlurVal").textContent = "0";
		document.getElementById("wpDimVal").textContent = "0";
		renderColorSwatches();
		wallpaperAddModalOverlay.classList.add("open");
	}
	document.getElementById("wpCancel").addEventListener("click", () => wallpaperAddModalOverlay.classList.remove(
		"open"));
	wallpaperAddModalOverlay.addEventListener("click", e => {
		if (e.target === wallpaperAddModalOverlay) wallpaperAddModalOverlay.classList.remove("open")
	});
	document.getElementById("wpBlur").addEventListener("input", e => {
		document.getElementById("wpBlurVal").textContent = e.target.value
	});
	document.getElementById("wpDim").addEventListener("input", e => {
		document.getElementById("wpDimVal").textContent = e.target.value
	});
	document.getElementById("wpFile").addEventListener("change", () => {
		const file = document.getElementById("wpFile").files[0];
		if (file) {
			pendingWallpaperFile = file;
			document.getElementById("wpFileHint").textContent = "已选择：" + file.name + "（" + formatSize(file
				.size) + "）"
		} else {
			pendingWallpaperFile = null;
			document.getElementById("wpFileHint").textContent = "未选择文件"
		}
	});
	document.getElementById("wpClearFile").addEventListener("click", () => {
		pendingWallpaperFile = null;
		document.getElementById("wpFile").value = "";
		document.getElementById("wpFileHint").textContent = "未选择文件"
	});
	document.getElementById("wallpaperAddForm").addEventListener("submit", async e => {
		e.preventDefault();
		const name = document.getElementById("wpName").value.trim();
		if (!name) {
			alert("请填写壁纸名称");
			return
		}
		const url = document.getElementById("wpUrl").value.trim();
		const blur = Number(document.getElementById("wpBlur").value) || 0;
		const dim = Number(document.getElementById("wpDim").value) || 0;
		const id = "wp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
		let type = "color";
		try {
			if (pendingWallpaperFile) {
				await mediaSet("wallpaper:" + id, pendingWallpaperFile);
				type = "image"
			} else if (url) {
				type = "image"
			}
		} catch (err) {
			alert("保存失败：" + (err && err.message ? err.message : "请检查存储"));
			return
		}
		wallpaperLib.items.push({
			id,
			name,
			type,
			color: pendingWallpaperColor,
			imgUrl: url,
			hasFile: !!pendingWallpaperFile,
			blur,
			dim
		});
		wallpaperLib.activeId = id;
		saveWallpaperLib();
		await ensureWallpaperUrls();
		await applyWallpaper();
		wallpaperAddModalOverlay.classList.remove("open");
		render();
		alert("已添加到壁纸库并应用为网站背景");
	});

	/* ============ 图片库 ============ */
	let imageLib = {
		items: []
	};

	function loadImageLib() {
		try {
			const raw = localStorage.getItem(IMAGE_LIB_KEY);
			if (raw) {
				const p = JSON.parse(raw);
				imageLib = {
					items: Array.isArray(p.items) ? p.items : []
				};
				return
			}
		} catch (e) {}
		imageLib = {
			items: []
		}
	}

	function saveImageLib() {
		try {
			localStorage.setItem(IMAGE_LIB_KEY, JSON.stringify(imageLib))
		} catch (e) {}
	}
	async function ensureImageLibUrls() {
		const tasks = [];
		imageLib.items.forEach(it => {
			if (it.hasFile) {
				const k = "img:" + it.id;
				if (!urlCache.has(k)) {
					tasks.push(mediaGet(k).then(b => {
						if (b) urlCache.set(k, URL.createObjectURL(b))
					}).catch(() => {}))
				}
			}
		});
		await Promise.all(tasks)
	}

	function openImagePreview(id) {
		const it = imageLib.items.find(x => x.id === id);
		if (!it) return;
		let url = it.imgUrl || '';
		if (it.hasFile) {
			const u = urlCache.get('img:' + it.id);
			if (u) url = u
		}
		openPreview({
			kind: 'image',
			id: it.id,
			type: 'image',
			url,
			title: it.name || '图片',
			meta: (it.hasFile ? '本地图片' : '外链图片')
		});
	}

	function renderImageLibView() {
		const items = imageLib.items;
		const topBar =
			`<div style="display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap;"><button type="button" class="btn-add" id="addImageBtn" style="display:inline-block">＋ 上传图片</button></div>`;
		if (items.length === 0) {
			viewRoot.innerHTML =
				`${topBar}<div class="lib-grid"><div class="empty-state">图片库还没有图片。<br>点击上方「＋ 上传图片」，支持外链 URL 与本地图片。</div></div>`;
			const addBtn = document.getElementById("addImageBtn");
			if (addBtn) addBtn.addEventListener("click", openImageAddModal);
			return
		}
		const html = items.map(it => {
			let url = it.imgUrl || "";
			if (it.hasFile) {
				const u = urlCache.get("img:" + it.id);
				if (u) url = u
			}
			return `<article class="lib-card" data-iid="${escapeAttr(it.id)}">
<div class="lib-thumb" data-iid="${escapeAttr(it.id)}"><img src="${escapeAttr(url)}" alt="${escapeAttr(it.name||"")}" loading="lazy" onerror="this.style.display='none'"></div>
<div class="lib-body"><div class="lib-name">${escapeHtml(it.name||"未命名图片")}</div><div class="lib-meta">${it.hasFile?"本地图片 · 点击缩略图查看":"外链图片 · 点击缩略图查看"}</div>
<div class="lib-actions"><button type="button" class="idownload-btn" data-iid="${escapeAttr(it.id)}">下载</button><button type="button" class="danger idel-btn" data-iid="${escapeAttr(it.id)}">删除</button></div></div></article>`;
		}).join("");
		viewRoot.innerHTML = `${topBar}<div class="lib-grid">${html}</div>`;
		const addBtn = document.getElementById("addImageBtn");
		if (addBtn) addBtn.addEventListener("click", openImageAddModal);
	}

	const imageAddModalOverlay = document.getElementById("imageAddModalOverlay");
	let pendingImageFile = null;

	function openImageAddModal() {
		pendingImageFile = null;
		document.getElementById("imageAddForm").reset();
		document.getElementById("imFileHint").textContent = "未选择文件";
		imageAddModalOverlay.classList.add("open");
	}
	document.getElementById("imCancel").addEventListener("click", () => imageAddModalOverlay.classList.remove(
		"open"));
	imageAddModalOverlay.addEventListener("click", e => {
		if (e.target === imageAddModalOverlay) imageAddModalOverlay.classList.remove("open")
	});
	document.getElementById("imFile").addEventListener("change", () => {
		const file = document.getElementById("imFile").files[0];
		if (file) {
			pendingImageFile = file;
			document.getElementById("imFileHint").textContent = "已选择：" + file.name + "（" + formatSize(file
				.size) + "）"
		} else {
			pendingImageFile = null;
			document.getElementById("imFileHint").textContent = "未选择文件"
		}
	});
	document.getElementById("imClearFile").addEventListener("click", () => {
		pendingImageFile = null;
		document.getElementById("imFile").value = "";
		document.getElementById("imFileHint").textContent = "未选择文件"
	});
	document.getElementById("imageAddForm").addEventListener("submit", async e => {
		e.preventDefault();
		const name = document.getElementById("imName").value.trim();
		if (!name) {
			alert("请填写图片名称");
			return
		}
		const url = document.getElementById("imUrl").value.trim();
		if (!pendingImageFile && !url) {
			alert("请上传本地图片或填写图片 URL");
			return
		}
		const id = "im_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6);
		try {
			if (pendingImageFile) {
				await mediaSet("img:" + id, pendingImageFile)
			}
		} catch (err) {
			alert("保存失败：" + (err && err.message ? err.message : "请检查存储"));
			return
		}
		imageLib.items.push({
			id,
			name,
			imgUrl: url,
			hasFile: !!pendingImageFile
		});
		saveImageLib();
		imageAddModalOverlay.classList.remove("open");
		render();
		alert("已添加到图片库");
	});

	/* ============ 用户管理 ============ */
	const userAdminModalOverlay = document.getElementById("userAdminModalOverlay");

	function openUserAdminModal() {
		if (!isAdmin()) {
			alert("仅管理员可查看用户管理");
			return
		}
		renderUserAdminList();
		userAdminModalOverlay.classList.add("open")
	}

	function renderUserAdminList() {
		const list = document.getElementById("userAdminList");
		if (!list) return;
		if (!users.length) {
			list.innerHTML = '<div class="file-hint" style="text-align:center;padding:10px 0;">暂无用户</div>';
			return
		}
		list.innerHTML = users.map(u => {
			const isSelf = currentUser && u.username === currentUser.username;
			const isAdminUser = u.role === "admin";
			return `<div class="user-admin-item" data-username="${escapeAttr(u.username)}"><div class="ua-top"><span class="ua-name">${escapeHtml(u.nickname||u.username)} <span class="file-hint" style="display:inline;">(${escapeHtml(u.username)})</span></span><span class="ua-role ${isAdminUser?"admin":""}">${isAdminUser?"管理员":"普通用户"}</span></div><div class="ua-row"><span class="k">用户名：</span><span class="v">${escapeHtml(u.username)}</span></div><div class="ua-row"><span class="k">密码：</span><span class="v"><span class="ua-pwd">${escapeHtml(u.password)}</span></span></div><div class="ua-row"><span class="k">密保问题：</span><span class="v">${escapeHtml(u.securityQuestion||"未设置")}</span></div><div class="ua-row"><span class="k">密保答案：</span><span class="v">${escapeHtml(u.securityAnswer||"未设置")}</span></div><div class="ua-actions">${!isSelf?`<button type="button" class="mini-btn ua-toggle-role" data-username="${escapeAttr(u.username)}">${isAdminUser?"降为普通用户":"设为管理员"}</button>`:""}${!isSelf?`<button type="button" class="mini-btn danger ua-del" data-username="${escapeAttr(u.username)}">删除用户</button>`:""}${isSelf?`<span class="file-hint">（当前登录账号）</span>`:""}</div></div>`;
		}).join("");
		list.querySelectorAll(".ua-toggle-role").forEach(btn => {
			btn.addEventListener("click", () => {
				const uname = btn.dataset.username;
				const u = users.find(x => x.username === uname);
				if (!u) return;
				const newRole = u.role === "admin" ? "customer" : "admin";
				if (!confirm(`确定将 ${uname} 的角色切换为「${newRole==="admin"?"管理员":"普通用户"}」吗？`)) return;
				u.role = newRole;
				saveUsers();
				if (currentUser && currentUser.username === uname) {
					currentUser.role = newRole
				}
				updateUserUI();
				renderUserAdminList();
			})
		});
		list.querySelectorAll(".ua-del").forEach(btn => {
			btn.addEventListener("click", () => {
				const uname = btn.dataset.username;
				if (currentUser && currentUser.username === uname) {
					alert("不能删除当前登录账号");
					return
				}
				if (!confirm(`确定删除用户 ${uname} 吗？该操作不可恢复。`)) return;
				users = users.filter(u => u.username !== uname);
				saveUsers();
				renderUserAdminList();
				updateUserUI();
			})
		});
	}
	document.getElementById("userAdminBtn").addEventListener("click", openUserAdminModal);
	document.getElementById("uaClose").addEventListener("click", () => userAdminModalOverlay.classList.remove(
		"open"));
	userAdminModalOverlay.addEventListener("click", e => {
		if (e.target === userAdminModalOverlay) userAdminModalOverlay.classList.remove("open")
	});

	/* ============ 卡片事件 ============ */
	function bindCardEvents() {
		if (isAdmin()) {
			viewRoot.querySelectorAll(".edit-btn").forEach(btn => {
				btn.addEventListener("click", () => openModal(btn.dataset.id))
			});
			viewRoot.querySelectorAll(".delete-btn").forEach(btn => {
				btn.addEventListener("click", async () => {
					if (!isAdmin()) return;
					if (!confirm("确定删除这个角色吗？已上传的图片和视频也会一并删除。")) return;
					const id = btn.dataset.id;
					const c = characters.find(x => x.id === id);
					try {
						if (c && c.hasImg) {
							await mediaDel(id + ":img");
							invalidateMediaUrl(id, "img")
						}
						if (c && c.hasVideo) {
							await mediaDel(id + ":video");
							invalidateMediaUrl(id, "video")
						}
					} catch (e) {}
					characters = characters.filter(x => x.id !== id);
					saveToStorage();
					render();
				})
			});
		}
		viewRoot.querySelectorAll(".play-btn, .video-play-overlay").forEach(btn => {
			btn.addEventListener("click", e => {
				e.stopPropagation();
				const c = characters.find(x => x.id === btn.dataset.id);
				if (!c) return;
				const src = getVideoSrc(c);
				if (src) openVideo(src)
			})
		});
	}

	document.getElementById("searchInput").addEventListener("input", e => {
		searchQuery = e.target.value.trim();
		render()
	});
	document.getElementById("filterPills").addEventListener("click", e => {
		const btn = e.target.closest(".filter-pill");
		if (!btn) return;
		document.querySelectorAll(".filter-pill").forEach(b => b.classList.remove("active"));
		btn.classList.add("active");
		roleFilter = btn.dataset.filter;
		render()
	});
	document.getElementById("tierFilter").addEventListener("change", e => {
		tierFilter = e.target.value;
		render()
	});
	document.getElementById("viewTabs").addEventListener("click", e => {
		const btn = e.target.closest(".view-tab");
		if (!btn) return;
		document.querySelectorAll(".view-tab").forEach(b => b.classList.remove("active"));
		btn.classList.add("active");
		currentView = btn.dataset.view;
		render();
	});

	/* 角色表单 */
	const overlay = document.getElementById("modalOverlay"),
		modalTitle = document.getElementById("modalTitle"),
		form = document.getElementById("charForm");
	const fImgFile = document.getElementById("fImgFile"),
		fVideoFile = document.getElementById("fVideoFile");
	const imgFileHint = document.getElementById("imgFileHint"),
		videoFileHint = document.getElementById("videoFileHint");
	const imgPreview = document.getElementById("imgPreview"),
		btnClearImgFile = document.getElementById("btnClearImgFile"),
		btnClearVideoFile = document.getElementById("btnClearVideoFile");
	let pendingImgFile = null,
		pendingVideoFile = null,
		removeImg = false,
		removeVideo = false;

	function resetFileState() {
		pendingImgFile = null;
		pendingVideoFile = null;
		removeImg = false;
		removeVideo = false;
		fImgFile.value = "";
		fVideoFile.value = "";
		imgPreview.style.display = "none";
		imgPreview.src = ""
	}

	function openModal(editId) {
		if (!isAdmin()) {
			alert("仅管理员可以编辑攻略内容");
			return
		}
		const isEdit = !!editId;
		modalTitle.textContent = isEdit ? "编辑角色" : "添加角色";
		document.getElementById("editId").value = isEdit ? editId : "";
		resetFileState();
		if (isEdit) {
			const c = characters.find(x => x.id === editId);
			if (!c) return;
			document.getElementById("fName").value = c.name || "";
			document.getElementById("fRole").value = c.role || "main";
			document.getElementById("fTier").value = c.tier || "T1";
			document.getElementById("fImg").value = c.img || "";
			document.getElementById("fVideo").value = c.video || "";
			document.getElementById("fEcho").value = c.echo || "";
			document.getElementById("fTeam").value = c.team || "";
			document.getElementById("fWeapon").value = c.weapon || "";
			document.getElementById("fTags").value = (c.tags || []).join(", ");
			document.getElementById("fChainAnalysis").value = c.chainAnalysis || "";
			document.getElementById("fMaterials").value = c.materials || "";
			document.getElementById("fSkillOrder").value = c.skillOrder || "";
			imgFileHint.textContent = c.hasImg ? "已有本地图片（可重新选择覆盖）" : "未选择文件";
			videoFileHint.textContent = c.hasVideo ? "已有本地视频（可重新选择覆盖）" : "未选择文件";
		} else {
			form.reset();
			document.getElementById("fTier").value = "T1";
			imgFileHint.textContent = "未选择文件";
			videoFileHint.textContent = "未选择文件";
		}
		overlay.classList.add("open");
	}

	function closeModal() {
		overlay.classList.remove("open")
	}
	document.getElementById("btnAdd").addEventListener("click", () => openModal(null));
	document.getElementById("btnCancel").addEventListener("click", closeModal);
	overlay.addEventListener("click", e => {
		if (e.target === overlay) closeModal()
	});

	fImgFile.addEventListener("change", () => {
		const file = fImgFile.files[0];
		if (file) {
			pendingImgFile = file;
			removeImg = false;
			imgFileHint.textContent = "已选择：" + file.name + "（" + formatSize(file.size) + "）";
			const url = URL.createObjectURL(file);
			imgPreview.src = url;
			imgPreview.style.display = "block";
			imgPreview.onload = () => {
				try {
					URL.revokeObjectURL(url)
				} catch (e) {}
			}
		} else {
			pendingImgFile = null;
			imgPreview.style.display = "none";
			imgPreview.src = "";
			imgFileHint.textContent = "未选择文件"
		}
	});
	fVideoFile.addEventListener("change", () => {
		const file = fVideoFile.files[0];
		if (file) {
			pendingVideoFile = file;
			removeVideo = false;
			videoFileHint.textContent = "已选择：" + file.name + "（" + formatSize(file.size) + "）"
		} else {
			pendingVideoFile = null;
			videoFileHint.textContent = "未选择文件"
		}
	});
	btnClearImgFile.addEventListener("click", () => {
		pendingImgFile = null;
		fImgFile.value = "";
		removeImg = true;
		imgPreview.style.display = "none";
		imgPreview.src = "";
		imgFileHint.textContent = "已标记清除（保存后生效）"
	});
	btnClearVideoFile.addEventListener("click", () => {
		pendingVideoFile = null;
		fVideoFile.value = "";
		removeVideo = true;
		videoFileHint.textContent = "已标记清除（保存后生效）"
	});

	form.addEventListener("submit", async e => {
		e.preventDefault();
		if (!isAdmin()) {
			alert("仅管理员可以修改攻略内容");
			return
		}
		const name = document.getElementById("fName").value.trim();
		if (!name) return;
		const editId = document.getElementById("editId").value;
		const existing = editId ? characters.find(c => c.id === editId) : null;
		const id = existing ? existing.id : ("custom_" + Date.now() + "_" + Math.random().toString(36)
			.slice(2, 6));
		let hasImg = existing ? !!existing.hasImg : false,
			hasVideo = existing ? !!existing.hasVideo : false;
		try {
			if (pendingImgFile) {
				await mediaSet(id + ":img", pendingImgFile);
				hasImg = true;
				invalidateMediaUrl(id, "img")
			} else if (removeImg && existing) {
				await mediaDel(id + ":img");
				hasImg = false;
				invalidateMediaUrl(id, "img")
			}
			if (pendingVideoFile) {
				await mediaSet(id + ":video", pendingVideoFile);
				hasVideo = true;
				invalidateMediaUrl(id, "video")
			} else if (removeVideo && existing) {
				await mediaDel(id + ":video");
				hasVideo = false;
				invalidateMediaUrl(id, "video")
			}
		} catch (err) {
			alert("媒体保存失败：" + (err && err.message ? err.message : "请检查存储"))
		}
		const payload = {
			name,
			role: document.getElementById("fRole").value,
			tier: document.getElementById("fTier").value,
			img: document.getElementById("fImg").value.trim(),
			video: document.getElementById("fVideo").value.trim(),
			echo: document.getElementById("fEcho").value.trim(),
			team: document.getElementById("fTeam").value.trim(),
			weapon: document.getElementById("fWeapon").value.trim(),
			tags: document.getElementById("fTags").value.split(/[,，]/).map(s => s.trim()).filter(
				Boolean),
			chainAnalysis: document.getElementById("fChainAnalysis").value.trim(),
			materials: document.getElementById("fMaterials").value.trim(),
			skillOrder: document.getElementById("fSkillOrder").value.trim(),
			hasImg,
			hasVideo
		};
		if (existing) {
			Object.assign(existing, payload)
		} else {
			characters.push({
				id,
				...payload
			})
		}
		saveToStorage();
		closeModal();
		render();
	});

	/* 视频播放 */
	const videoModal = document.getElementById("videoModal"),
		videoPlayer = document.getElementById("videoPlayer"),
		videoClose = document.getElementById("videoClose");

	function openVideo(src) {
		videoPlayer.src = src;
		videoModal.classList.add("open");
		const p = videoPlayer.play();
		if (p && p.catch) p.catch(() => {})
	}

	function closeVideo() {
		videoPlayer.pause();
		videoPlayer.removeAttribute("src");
		videoPlayer.load();
		videoModal.classList.remove("open")
	}
	videoClose.addEventListener("click", closeVideo);
	videoModal.addEventListener("click", e => {
		if (e.target === videoModal) closeVideo()
	});

	/* ============ 库事件绑定 ============ */
	function bindLibEvents() {
		if (currentView === "wallpaperlib") {
			viewRoot.querySelectorAll(".wapply-btn").forEach(btn => {
				btn.addEventListener("click", () => applyWallpaperFromLib(btn.dataset.wid))
			});
			viewRoot.querySelectorAll(".wunapply-btn").forEach(btn => {
				btn.addEventListener("click", () => unapplyWallpaper())
			});
			viewRoot.querySelectorAll(".wdownload-btn").forEach(btn => {
				btn.addEventListener("click", async () => {
					const it = wallpaperLib.items.find(x => x.id === btn.dataset.wid);
					await downloadWallpaperItem(it);
				})
			});
			viewRoot.querySelectorAll(".wdel-btn").forEach(btn => {
				btn.addEventListener("click", async () => {
					const id = btn.dataset.wid;
					const it = wallpaperLib.items.find(x => x.id === id);
					if (!it) return;
					if (!confirm("确定删除这张壁纸吗？" + (it.hasFile ? "（本地文件也会一并删除）" : ""))) return;
					if (it.hasFile) {
						try {
							await mediaDel("wallpaper:" + it.id)
						} catch (e) {}
						invalidateMediaUrl("wp:" + it.id, "img")
					}
					const wasActive = wallpaperLib.activeId === id;
					wallpaperLib.items = wallpaperLib.items.filter(x => x.id !== id);
					if (wasActive) {
						wallpaperLib.activeId = null;
						await applyWallpaper()
					}
					saveWallpaperLib();
					render();
				})
			});
			viewRoot.querySelectorAll(".lib-thumb[data-wid]").forEach(el => {
				el.addEventListener("click", () => openWallpaperPreview(el.dataset.wid))
			});
		}
		if (currentView === "imagelib") {
			viewRoot.querySelectorAll(".idownload-btn").forEach(btn => {
				btn.addEventListener("click", async () => {
					const it = imageLib.items.find(x => x.id === btn.dataset.iid);
					await downloadImageItem(it);
				})
			});
			viewRoot.querySelectorAll(".idel-btn").forEach(btn => {
				btn.addEventListener("click", async () => {
					const id = btn.dataset.iid;
					const it = imageLib.items.find(x => x.id === id);
					if (!it) return;
					if (!confirm("确定删除这张图片吗？" + (it.hasFile ? "（本地文件也会一并删除）" : ""))) return;
					if (it.hasFile) {
						try {
							await mediaDel("img:" + it.id)
						} catch (e) {}
						invalidateMediaUrl("img:" + it.id, "img")
					}
					imageLib.items = imageLib.items.filter(x => x.id !== id);
					saveImageLib();
					render();
				})
			});
			viewRoot.querySelectorAll(".lib-thumb[data-iid]").forEach(el => {
				el.addEventListener("click", () => openImagePreview(el.dataset.iid))
			});
		}
	}

	/* ============ 初始化 ============ */
	users = loadUsers();
	loadFromStorage();
	loadEndgame();
	loadEvents();
	loadBgMusic();
	loadWallpaperLib();
	loadImageLib();

	(async function initVisual() {
		await ensureWallpaperUrls();
		applyWallpaper();
		await ensureBgMusicUrl();
		updateBgPlayerUI();
		if (bgMusic.wantPlay === true) {
			applyBgMusicAndPlay(true)
		}
	})();

	if (loadSession()) {
		hideAuthOverlay();
		updateUserUI();
		render();
	} else {
		showAuthOverlay();
		updateUserUI();
	}

	window.resetGuideData = function() {
		if (!isAdmin()) {
			alert("仅管理员可操作");
			return
		}
		if (confirm("确定恢复为初始数据？自定义角色、活动与已上传媒体将被清除。")) {
			localStorage.removeItem(STORAGE_KEY);
			localStorage.removeItem(ENDGAME_KEY);
			localStorage.removeItem(EVENTS_KEY);
			(async () => {
				try {
					const db = await openDB();
					const tx = db.transaction(STORE, "readwrite");
					tx.objectStore(STORE).clear();
					tx.oncomplete = () => {
						urlCache.forEach(u => {
							try {
								URL.revokeObjectURL(u)
							} catch (e) {}
						});
						urlCache.clear();
						characters = seedCharacters.map(c => ({
							...c
						}));
						endgameData = JSON.parse(JSON.stringify(seedEndgame));
						events = JSON.parse(JSON.stringify(seedEvents));
						saveToStorage();
						saveEndgame();
						saveEvents();
						render()
					};
				} catch (e) {
					characters = seedCharacters.map(c => ({
						...c
					}));
					endgameData = JSON.parse(JSON.stringify(seedEndgame));
					events = JSON.parse(JSON.stringify(seedEvents));
					saveToStorage();
					saveEndgame();
					saveEvents();
					render()
				}
			})();
		}
	};
})();