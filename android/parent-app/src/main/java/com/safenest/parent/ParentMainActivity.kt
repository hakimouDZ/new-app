package com.safenest.parent

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseAuthException
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.UserProfileChangeRequest
import com.safenest.core.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlin.random.Random

private fun formatParentAuthError(e: Exception): String {
    if (e is FirebaseAuthException) {
        return when (e.errorCode) {
            "ERROR_OPERATION_NOT_ALLOWED" ->
                "Email/Password sign-in is disabled in Firebase Console. Enable Email/Password under Authentication -> Sign-in method."
            "ERROR_INVALID_EMAIL" -> "Please enter a valid email address."
            "ERROR_USER_NOT_FOUND", "ERROR_WRONG_PASSWORD", "ERROR_INVALID_CREDENTIAL" ->
                "Incorrect email or password."
            "ERROR_EMAIL_ALREADY_IN_USE" ->
                "An account with this email already exists. Switch to Sign In."
            "ERROR_WEAK_PASSWORD" -> "Password must be at least 6 characters."
            "ERROR_TOO_MANY_REQUESTS" -> "Too many attempts. Please wait a moment and try again."
            else -> e.localizedMessage ?: "Authentication failed (${e.errorCode})."
        }
    }
    val msg = e.localizedMessage ?: e.message ?: ""
    if (msg.contains("operation-not-allowed", ignoreCase = true)) {
        return "Email/Password sign-in is disabled in Firebase Console. Enable Email/Password under Authentication -> Sign-in method."
    }
    return msg.ifBlank { "Sign-in failed. Please try again." }
}

class ParentMainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val auth = FirebaseConfigProvider.auth(this)
        val repo = SafeNestRepository(FirebaseConfigProvider.firestore(this))

        setContent {
            MaterialTheme(
                colorScheme = lightColorScheme(
                    primary = Color(0xFF0F766E),
                    onPrimary = Color.White,
                    background = Color(0xFFF8FAFC),
                    surface = Color.White,
                    onSurface = Color(0xFF0F172A)
                )
            ) {
                ParentAppRoot(auth = auth, repo = repo)
            }
        }
    }
}

@Composable
fun ParentAppRoot(auth: FirebaseAuth, repo: SafeNestRepository) {
    val scope = rememberCoroutineScope()
    var currentUser by remember { mutableStateOf<FirebaseUser?>(auth.currentUser) }
    var authError by remember { mutableStateOf<String?>(null) }
    var authNotice by remember { mutableStateOf<String?>(null) }
    var signingIn by remember { mutableStateOf(false) }

    DisposableEffect(auth) {
        val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            val user = firebaseAuth.currentUser
            currentUser = user
            if (user != null) {
                scope.launch {
                    runCatching {
                        repo.ensureParentProfile(
                            uid = user.uid,
                            displayName = user.displayName?.takeIf { it.isNotBlank() } ?: "Parent",
                            email = user.email ?: "parent@example.com"
                        )
                    }
                }
            }
        }
        auth.addAuthStateListener(listener)
        onDispose { auth.removeAuthStateListener(listener) }
    }

    val user = currentUser
    if (user == null) {
        ParentSignInScreen(
            signingIn = signingIn,
            error = authError,
            notice = authNotice,
            onClearMessages = {
                authError = null
                authNotice = null
            },
            onSubmit = { isSignUp, fullName, email, password ->
                val cleanEmail = email.trim()
                if (cleanEmail.isEmpty() || password.isEmpty()) {
                    authError = "Please enter both email and password."
                    return@ParentSignInScreen
                }
                if (isSignUp && password.length < 6) {
                    authError = "Password must be at least 6 characters."
                    return@ParentSignInScreen
                }
                scope.launch {
                    signingIn = true
                    authError = null
                    authNotice = null
                    try {
                        if (isSignUp) {
                            val res = auth.createUserWithEmailAndPassword(cleanEmail, password).await()
                            val createdUser = res.user
                            val cleanName = fullName.trim().ifBlank { cleanEmail.substringBefore("@") }
                            if (createdUser != null) {
                                runCatching {
                                    createdUser.updateProfile(
                                        UserProfileChangeRequest.Builder()
                                            .setDisplayName(cleanName)
                                            .build()
                                    ).await()
                                }
                                runCatching {
                                    repo.ensureParentProfile(
                                        uid = createdUser.uid,
                                        displayName = cleanName,
                                        email = createdUser.email ?: cleanEmail
                                    )
                                }
                            }
                        } else {
                            auth.signInWithEmailAndPassword(cleanEmail, password).await()
                        }
                    } catch (e: Exception) {
                        authError = formatParentAuthError(e)
                    } finally {
                        signingIn = false
                    }
                }
            },
            onResetPassword = { email ->
                val cleanEmail = email.trim()
                if (cleanEmail.isEmpty()) {
                    authError = "Enter your email address first to reset your password."
                    return@ParentSignInScreen
                }
                scope.launch {
                    signingIn = true
                    authError = null
                    authNotice = null
                    try {
                        auth.sendPasswordResetEmail(cleanEmail).await()
                        authNotice = "Password reset link sent to $cleanEmail."
                    } catch (e: Exception) {
                        authError = formatParentAuthError(e)
                    } finally {
                        signingIn = false
                    }
                }
            }
        )
    } else {
        ParentConsoleScreen(
            parentId = user.uid,
            repo = repo,
            onSignOut = {
                auth.signOut()
            }
        )
    }
}

@Composable
fun ParentSignInScreen(
    signingIn: Boolean,
    error: String?,
    notice: String?,
    onClearMessages: () -> Unit,
    onSubmit: (isSignUp: Boolean, fullName: String, email: String, password: String) -> Unit,
    onResetPassword: (email: String) -> Unit
) {
    var isSignUp by remember { mutableStateOf(false) }
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    Surface(modifier = Modifier.fillMaxSize(), color = Color(0xFFF8FAFC)) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .imePadding()
                .padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Icon(
                imageVector = Icons.Filled.Shield,
                contentDescription = null,
                tint = Color(0xFF0F766E),
                modifier = Modifier.size(56.dp)
            )
            Spacer(modifier = Modifier.height(14.dp))
            Text(
                text = "SafeNest Parent",
                fontSize = 26.sp,
                fontWeight = FontWeight.Bold,
                color = Color(0xFF0F172A)
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Monitor screen time, block apps, track GPS safe zones, and manage your child's phone from anywhere.",
                fontSize = 14.sp,
                color = Color(0xFF475569)
            )
            Spacer(modifier = Modifier.height(20.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (!isSignUp) {
                    Button(
                        onClick = { onClearMessages() },
                        modifier = Modifier.weight(1f)
                    ) { Text("Sign In") }
                    OutlinedButton(
                        onClick = {
                            isSignUp = true
                            onClearMessages()
                        },
                        modifier = Modifier.weight(1f)
                    ) { Text("Create Account") }
                } else {
                    OutlinedButton(
                        onClick = {
                            isSignUp = false
                            onClearMessages()
                        },
                        modifier = Modifier.weight(1f)
                    ) { Text("Sign In") }
                    Button(
                        onClick = { onClearMessages() },
                        modifier = Modifier.weight(1f)
                    ) { Text("Create Account") }
                }
            }

            if (error != null) {
                Spacer(modifier = Modifier.height(14.dp))
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2)),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = error,
                        color = Color(0xFFB91C1C),
                        fontSize = 12.sp,
                        modifier = Modifier.padding(12.dp)
                    )
                }
            }

            if (notice != null) {
                Spacer(modifier = Modifier.height(14.dp))
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFF0FDFA)),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = notice,
                        color = Color(0xFF0F766E),
                        fontSize = 12.sp,
                        modifier = Modifier.padding(12.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            if (isSignUp) {
                OutlinedTextField(
                    value = fullName,
                    onValueChange = { fullName = it },
                    label = { Text("Parent Name") },
                    singleLine = true,
                    enabled = !signingIn,
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(modifier = Modifier.height(10.dp))
            }

            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text("Email") },
                singleLine = true,
                enabled = !signingIn,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                modifier = Modifier.fillMaxWidth()
            )
            Spacer(modifier = Modifier.height(10.dp))

            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                label = { Text("Password") },
                singleLine = true,
                enabled = !signingIn,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                trailingIcon = {
                    IconButton(onClick = { showPassword = !showPassword }) {
                        Icon(
                            imageVector = if (showPassword) Icons.Filled.VisibilityOff else Icons.Filled.Visibility,
                            contentDescription = if (showPassword) "Hide password" else "Show password"
                        )
                    }
                },
                modifier = Modifier.fillMaxWidth()
            )

            if (!isSignUp) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End
                ) {
                    TextButton(
                        onClick = { onResetPassword(email) },
                        enabled = !signingIn
                    ) {
                        Text("Forgot password?")
                    }
                }
            } else {
                Spacer(modifier = Modifier.height(16.dp))
            }

            Button(
                onClick = { onSubmit(isSignUp, fullName, email, password) },
                enabled = !signingIn,
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) {
                Text(
                    when {
                        signingIn && isSignUp -> "Creating account..."
                        signingIn -> "Signing in..."
                        isSignUp -> "Create Account"
                        else -> "Sign In"
                    }
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ParentConsoleScreen(
    parentId: String,
    repo: SafeNestRepository,
    onSignOut: () -> Unit
) {
    val scope = rememberCoroutineScope()
    val children by repo.observeChildren(parentId).collectAsState(initial = emptyList())
    var selectedChildId by remember { mutableStateOf<String?>(null) }
    var activeTab by remember { mutableIntStateOf(0) }
    var showPairDialog by remember { mutableStateOf(false) }

    LaunchedEffect(children) {
        if (selectedChildId == null || children.none { it.id == selectedChildId }) {
            selectedChildId = children.firstOrNull()?.id
        }
    }

    val activeChild = children.firstOrNull { it.id == selectedChildId }

    val appRules by remember(parentId, selectedChildId) {
        val cid = selectedChildId
        if (cid != null) repo.observeAppRules(parentId, cid)
        else kotlinx.coroutines.flow.flowOf(emptyList<AppRule>())
    }.collectAsState(initial = emptyList())

    val schedules by remember(parentId, selectedChildId) {
        val cid = selectedChildId
        if (cid != null) repo.observeSchedules(parentId, cid)
        else kotlinx.coroutines.flow.flowOf(emptyList<DowntimeSchedule>())
    }.collectAsState(initial = emptyList())

    val geofences by remember(parentId, selectedChildId) {
        val cid = selectedChildId
        if (cid != null) repo.observeGeofences(parentId, cid)
        else kotlinx.coroutines.flow.flowOf(emptyList<GeofenceZone>())
    }.collectAsState(initial = emptyList())

    val alerts by remember(parentId, selectedChildId) {
        val cid = selectedChildId
        if (cid != null) repo.observeAlerts(parentId, cid)
        else kotlinx.coroutines.flow.flowOf(emptyList<SafetyAlert>())
    }.collectAsState(initial = emptyList())

    val commands by remember(parentId, selectedChildId) {
        val cid = selectedChildId
        if (cid != null) repo.observePendingCommands(parentId, cid)
        else kotlinx.coroutines.flow.flowOf(emptyList<RemoteCommand>())
    }.collectAsState(initial = emptyList())

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = "SafeNest Parent",
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp
                    )
                },
                actions = {
                    IconButton(onClick = { showPairDialog = true }) {
                        Icon(Icons.Filled.Add, contentDescription = "Pair child device")
                    }
                    IconButton(onClick = onSignOut) {
                        Icon(Icons.Filled.ExitToApp, contentDescription = "Sign out")
                    }
                }
            )
        },
        bottomBar = {
            NavigationBar {
                val tabs = listOf(
                    "Overview" to Icons.Filled.Shield,
                    "Live" to Icons.Filled.Visibility,
                    "Location" to Icons.Filled.LocationOn,
                    "Apps" to Icons.Filled.Apps,
                    "Alerts" to Icons.Filled.Notifications
                )
                tabs.forEachIndexed { index, (label, icon) ->
                    NavigationBarItem(
                        selected = activeTab == index,
                        onClick = { activeTab = index },
                        icon = { Icon(icon, contentDescription = label) },
                        label = { Text(label, maxLines = 1) }
                    )
                }
            }
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(Color(0xFFF8FAFC))
        ) {
            if (children.isNotEmpty()) {
                ScrollableTabRow(
                    selectedTabIndex = children.indexOfFirst { it.id == selectedChildId }.coerceAtLeast(0),
                    edgePadding = 16.dp
                ) {
                    children.forEach { child ->
                        Tab(
                            selected = child.id == selectedChildId,
                            onClick = { selectedChildId = child.id },
                            text = { Text(child.name, fontWeight = FontWeight.Medium) }
                        )
                    }
                }
            }

            if (activeChild == null) {
                Box(
                    modifier = Modifier.fillMaxSize().padding(24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(
                            text = "No child devices paired yet.",
                            fontWeight = FontWeight.SemiBold,
                            fontSize = 16.sp
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        Button(onClick = { showPairDialog = true }) {
                            Text("Pair Child Device")
                        }
                    }
                }
            } else {
                when (activeTab) {
                    0 -> ParentOverviewTab(parentId, activeChild, appRules, alerts, repo)
                    1 -> ParentLiveTab(parentId, activeChild, commands, repo)
                    2 -> ParentLocationTab(parentId, activeChild, geofences, repo)
                    3 -> ParentAppsTimeTab(parentId, activeChild, appRules, schedules, repo)
                    4 -> ParentAlertsTab(parentId, activeChild.id, alerts, repo)
                }
            }
        }
    }

    if (showPairDialog) {
        PairChildDialog(
            parentId = parentId,
            repo = repo,
            onDismiss = { showPairDialog = false },
            onPaired = { newChildId ->
                selectedChildId = newChildId
                showPairDialog = false
            }
        )
    }
}

@Composable
fun ParentOverviewTab(
    parentId: String,
    child: ChildDevice,
    appRules: List<AppRule>,
    alerts: List<SafetyAlert>,
    repo: SafeNestRepository
) {
    val scope = rememberCoroutineScope()
    val remaining = (child.dailyLimitMinutes - child.usedMinutesToday).coerceAtLeast(0)
    val openAlerts = alerts.count { !it.resolved }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                shape = RoundedCornerShape(12.dp)
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "${child.name} · ${child.deviceName}",
                        fontWeight = FontWeight.Bold,
                        fontSize = 17.sp
                    )
                    Text(
                        text = "Pair Code: ${child.pairingCode} · Battery: ${child.batteryPercent}% · Active: ${child.activeApp}",
                        fontSize = 12.sp,
                        color = Color(0xFF64748B)
                    )
                    Text(
                        text = "Parent ID (for Child APK): $parentId",
                        fontSize = 11.sp,
                        fontFamily = FontFamily.Monospace,
                        color = Color(0xFF0F766E)
                    )
                    HorizontalDivider()
                    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Button(
                            onClick = {
                                scope.launch {
                                    runCatching { repo.toggleLock(parentId, child.id, !child.isLocked) }
                                }
                            },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (child.isLocked) Color(0xFF15803D) else Color(0xFFB91C1C)
                            ),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(
                                imageVector = if (child.isLocked) Icons.Filled.LockOpen else Icons.Filled.Lock,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (child.isLocked) "Unlock" else "Lock Now")
                        }
                        OutlinedButton(
                            onClick = {
                                scope.launch {
                                    runCatching {
                                        repo.updateDailyLimit(parentId, child.id, child.dailyLimitMinutes + 30)
                                    }
                                }
                            },
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("+30m Bonus")
                        }
                    }
                }
            }
        }

        item {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                MetricBox("Used Today", "${child.usedMinutesToday}m", "Left: ${remaining}m", Modifier.weight(1f))
                MetricBox("Open Alerts", "$openAlerts", child.currentZone.ifBlank { "No Zone" }, Modifier.weight(1f))
            }
        }

        item {
            Text("Top Applications", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
        }

        items(appRules.take(5)) { rule ->
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(rule.appName, fontWeight = FontWeight.Medium)
                        Text("${rule.category} · ${rule.status}", fontSize = 12.sp, color = Color(0xFF64748B))
                    }
                    Text("${rule.usedMinutesToday}m", fontFamily = FontFamily.Monospace)
                }
            }
        }
    }
}

@Composable
fun MetricBox(title: String, value: String, subtitle: String, modifier: Modifier = Modifier) {
    Card(colors = CardDefaults.cardColors(containerColor = Color.White), modifier = modifier) {
        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(title, fontSize = 12.sp, color = Color(0xFF64748B))
            Text(value, fontSize = 22.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Monospace)
            Text(subtitle, fontSize = 12.sp, color = Color(0xFF475569))
        }
    }
}

@Composable
fun ParentLiveTab(
    parentId: String,
    child: ChildDevice,
    commands: List<RemoteCommand>,
    repo: SafeNestRepository
) {
    val scope = rememberCoroutineScope()
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Live Screen & Surroundings", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text(
                        text = "Active App: ${child.activeApp} (${child.activeScreenTitle})",
                        fontSize = 13.sp,
                        color = Color(0xFF334155)
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { scope.launch { runCatching { repo.sendCommand(parentId, child.id, "capture_screen") } } },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Filled.PhoneAndroid, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Screen", fontSize = 12.sp)
                        }
                        Button(
                            onClick = { scope.launch { runCatching { repo.sendCommand(parentId, child.id, "capture_rear_camera") } } },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Filled.PhotoCamera, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Camera", fontSize = 12.sp)
                        }
                        Button(
                            onClick = { scope.launch { runCatching { repo.sendCommand(parentId, child.id, "start_audio") } } },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Filled.Mic, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Audio", fontSize = 12.sp)
                        }
                    }
                }
            }
        }

        item {
            Text("Remote Command History", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
        }

        items(commands) { cmd ->
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(modifier = Modifier.fillMaxWidth().padding(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(cmd.command, fontWeight = FontWeight.Medium)
                        Text(
                            text = cmd.status,
                            fontSize = 12.sp,
                            color = if (cmd.status == "completed") Color(0xFF15803D) else Color(0xFFD97706)
                        )
                    }
                    if (cmd.resultSummary.isNotBlank()) {
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(cmd.resultSummary, fontSize = 12.sp, color = Color(0xFF64748B))
                    }
                }
            }
        }
    }
}

@Composable
fun ParentLocationTab(
    parentId: String,
    child: ChildDevice,
    geofences: List<GeofenceZone>,
    repo: SafeNestRepository
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var newZoneName by remember { mutableStateOf("") }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Current GPS Location", fontWeight = FontWeight.Bold, fontSize = 16.sp)
                    Text(child.locationLabel, fontSize = 14.sp)
                    Text(
                        text = "${child.locationLat}, ${child.locationLng}",
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp,
                        color = Color(0xFF64748B)
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = {
                                val uri = Uri.parse("geo:${child.locationLat},${child.locationLng}?q=${child.locationLat},${child.locationLng}(${Uri.encode(child.name)})")
                                runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, uri)) }
                            },
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Open in Maps")
                        }
                        OutlinedButton(
                            onClick = { scope.launch { runCatching { repo.sendCommand(parentId, child.id, "sync_location") } } },
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Refresh GPS")
                        }
                    }
                }
            }
        }

        item {
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Add Safe Zone at Current Location", fontWeight = FontWeight.SemiBold)
                    OutlinedTextField(
                        value = newZoneName,
                        onValueChange = { newZoneName = it },
                        label = { Text("Zone Name (e.g. School)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Button(
                        onClick = {
                            if (newZoneName.isNotBlank()) {
                                val name = newZoneName.trim()
                                newZoneName = ""
                                scope.launch {
                                    runCatching {
                                        repo.createGeofence(
                                            parentId,
                                            child.id,
                                            name,
                                            child.locationLat,
                                            child.locationLng,
                                            250.0,
                                            "custom"
                                        )
                                    }
                                }
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Save Safe Zone")
                    }
                }
            }
        }

        items(geofences) { zone ->
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text(zone.name, fontWeight = FontWeight.Medium)
                        Text("Radius ${zone.radiusMeters.toInt()}m · ${zone.zoneType}", fontSize = 12.sp, color = Color(0xFF64748B))
                    }
                    Icon(Icons.Filled.LocationOn, contentDescription = null, tint = Color(0xFF0F766E))
                }
            }
        }
    }
}

@Composable
fun ParentAppsTimeTab(
    parentId: String,
    child: ChildDevice,
    appRules: List<AppRule>,
    schedules: List<DowntimeSchedule>,
    repo: SafeNestRepository
) {
    val scope = rememberCoroutineScope()
    var sliderVal by remember(child.dailyLimitMinutes) { mutableFloatStateOf(child.dailyLimitMinutes.toFloat()) }

    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Daily Screen Allowance: ${sliderVal.toInt()} min", fontWeight = FontWeight.Bold)
                    Slider(
                        value = sliderVal,
                        onValueChange = { sliderVal = it },
                        onValueChangeFinished = {
                            scope.launch { runCatching { repo.updateDailyLimit(parentId, child.id, sliderVal.toInt()) } }
                        },
                        valueRange = 30f..480f,
                        steps = 29
                    )
                }
            }
        }

        item {
            Text("Downtime Schedules", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
        }

        items(schedules) { sched ->
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(sched.title, fontWeight = FontWeight.Medium)
                        Text("${sched.startTime} - ${sched.endTime}", fontSize = 12.sp, fontFamily = FontFamily.Monospace, color = Color(0xFF64748B))
                    }
                    Switch(
                        checked = sched.enabled,
                        onCheckedChange = { enabled ->
                            scope.launch { runCatching { repo.toggleSchedule(parentId, child.id, sched.id, enabled) } }
                        }
                    )
                }
            }
        }

        item {
            Text("App Blocker Rules", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
        }

        items(appRules) { rule ->
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(rule.appName, fontWeight = FontWeight.Medium)
                        Text("${rule.usedMinutesToday}m used", fontSize = 12.sp, color = Color(0xFF64748B))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf("allowed", "limited", "blocked").forEach { status ->
                            val selected = rule.status == status
                            FilterChip(
                                selected = selected,
                                onClick = {
                                    scope.launch {
                                        runCatching {
                                            repo.updateAppRule(
                                                parentId,
                                                child.id,
                                                rule.id,
                                                status,
                                                if (status == "blocked") 0 else rule.dailyLimitMinutes.coerceAtLeast(30)
                                            )
                                        }
                                    }
                                },
                                label = { Text(status) }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun ParentAlertsTab(
    parentId: String,
    childId: String,
    alerts: List<SafetyAlert>,
    repo: SafeNestRepository
) {
    val scope = rememberCoroutineScope()
    LazyColumn(
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        items(alerts) { alert ->
            Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(modifier = Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(alert.title, fontWeight = FontWeight.SemiBold)
                    Text(alert.detail, fontSize = 13.sp, color = Color(0xFF475569))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("${alert.severity} · ${alert.type}", fontSize = 11.sp, color = Color(0xFF64748B))
                        if (alert.resolved) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Filled.CheckCircle, contentDescription = null, tint = Color(0xFF15803D), modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Resolved", fontSize = 12.sp, color = Color(0xFF15803D))
                            }
                        } else {
                            TextButton(onClick = { scope.launch { runCatching { repo.resolveAlert(parentId, childId, alert.id) } } }) {
                                Text("Mark Resolved")
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun PairChildDialog(
    parentId: String,
    repo: SafeNestRepository,
    onDismiss: () -> Unit,
    onPaired: (String) -> Unit
) {
    val scope = rememberCoroutineScope()
    var name by remember { mutableStateOf("") }
    var ageText by remember { mutableStateOf("10") }
    var deviceName by remember { mutableStateOf("Android Phone") }
    var busy by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }
    val code = remember { Random.nextInt(100000, 999999).toString() }

    AlertDialog(
        onDismissRequest = { if (!busy) onDismiss() },
        title = { Text("Pair New Child Device") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Child Name") }, singleLine = true)
                OutlinedTextField(value = ageText, onValueChange = { ageText = it }, label = { Text("Age") }, singleLine = true)
                OutlinedTextField(value = deviceName, onValueChange = { deviceName = it }, label = { Text("Device Name") }, singleLine = true)
                Text("Pairing Code: $code", fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
                Text("Parent ID: $parentId", fontFamily = FontFamily.Monospace, fontSize = 11.sp)
                if (errorMsg != null) {
                    Text(errorMsg!!, color = Color(0xFFDC2626), fontSize = 12.sp)
                }
            }
        },
        confirmButton = {
            Button(
                enabled = !busy && name.isNotBlank(),
                onClick = {
                    scope.launch {
                        busy = true
                        errorMsg = null
                        try {
                            val id = repo.createChildDevice(
                                parentId = parentId,
                                name = name.trim(),
                                age = ageText.toIntOrNull() ?: 10,
                                deviceName = deviceName.trim().ifBlank { "Android Phone" },
                                pairingCode = code
                            )
                            onPaired(id)
                        } catch (e: Exception) {
                            errorMsg = e.localizedMessage ?: "Failed to pair device."
                        } finally {
                            busy = false
                        }
                    }
                }
            ) { Text(if (busy) "Pairing..." else "Create & Pair") }
        },
        dismissButton = {
            TextButton(enabled = !busy, onClick = onDismiss) { Text("Cancel") }
        }
    )
}
