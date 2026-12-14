package com.safenest.parent

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.OAuthProvider
import com.safenest.core.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import java.security.MessageDigest
import kotlin.random.Random

private const val SAFENEST_DEBUG_SHA1 = "C1:BD:BC:B0:F8:AE:23:66:43:DB:D4:47:8F:1F:B7:A6:7B:CC:B3:B9"

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

@Suppress("DEPRECATION")
private fun readApkSha1(context: Context): String? {
    return try {
        val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            val info = context.packageManager.getPackageInfo(
                context.packageName,
                PackageManager.GET_SIGNING_CERTIFICATES
            )
            info.signingInfo?.apkContentsSigners
        } else {
            val info = context.packageManager.getPackageInfo(
                context.packageName,
                PackageManager.GET_SIGNATURES
            )
            info.signatures
        }
        val certBytes = signatures?.firstOrNull()?.toByteArray() ?: return null
        val digest = MessageDigest.getInstance("SHA-1").digest(certBytes)
        digest.joinToString(":") { "%02X".format(it) }
    } catch (_: Exception) {
        null
    }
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
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var currentUser by remember { mutableStateOf<FirebaseUser?>(auth.currentUser) }
    var authError by remember { mutableStateOf<String?>(null) }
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
                            displayName = user.displayName ?: "Parent",
                            email = user.email ?: "parent@example.com"
                        )
                    }
                }
            }
        }
        auth.addAuthStateListener(listener)
        onDispose { auth.removeAuthStateListener(listener) }
    }

    val googleSignInClient = remember {
        val gso = GoogleSignInOptions.Builder(GoogleSignInOptions.DEFAULT_SIGN_IN)
            .requestIdToken(FirebaseConfigProvider.webClientId())
            .requestEmail()
            .build()
        GoogleSignIn.getClient(context, gso)
    }

    val launcher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        scope.launch {
            signingIn = true
            try {
                val task = GoogleSignIn.getSignedInAccountFromIntent(result.data)
                val account = task.getResult(ApiException::class.java)
                val idToken = account.idToken
                if (idToken != null) {
                    val credential = GoogleAuthProvider.getCredential(idToken, null)
                    auth.signInWithCredential(credential).await()
                    authError = null
                } else {
                    authError = "Missing Google ID token."
                }
            } catch (e: ApiException) {
                val actualSha1 = readApkSha1(context) ?: "unknown"
                authError = when (e.statusCode) {
                    CommonStatusCodes.DEVELOPER_ERROR ->
                        if (actualSha1 != SAFENEST_DEBUG_SHA1) {
                            "Error 10: This APK was signed with an old key ($actualSha1). Push the latest code to GitHub, rebuild the APK, install it, or register this SHA-1 in Firebase (${FirebaseConfigProvider.projectId()})."
                        } else {
                            "Error 10 (Developer Error): Add Android app '${context.packageName}' with SHA-1 '$actualSha1' in Firebase Console (${FirebaseConfigProvider.projectId()}) and Google Cloud Credentials, or use 'Continue with Google (Browser)' below."
                        }
                    12501 -> "Sign-in was canceled."
                    else -> "Google Sign-In failed (code ${e.statusCode}): ${e.localizedMessage ?: "Unknown error"}"
                }
            } catch (e: Exception) {
                authError = e.localizedMessage ?: "Sign-in failed."
            } finally {
                signingIn = false
            }
        }
    }

    val user = currentUser
    if (user == null) {
        ParentSignInScreen(
            signingIn = signingIn,
            error = authError,
            onSignInClick = {
                authError = null
                launcher.launch(googleSignInClient.signInIntent)
            },
            onBrowserSignInClick = {
                val activity = context.findActivity()
                if (activity == null) {
                    authError = "Unable to launch browser sign-in."
                } else {
                    scope.launch {
                        signingIn = true
                        authError = null
                        try {
                            val provider = OAuthProvider.newBuilder("google.com").build()
                            auth.startActivityForSignInWithProvider(activity, provider).await()
                        } catch (e: Exception) {
                            authError = e.localizedMessage ?: "Browser sign-in failed."
                        } finally {
                            signingIn = false
                        }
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
                googleSignInClient.signOut()
            }
        )
    }
}

@Composable
fun ParentSignInScreen(
    signingIn: Boolean,
    error: String?,
    onSignInClick: () -> Unit,
    onBrowserSignInClick: () -> Unit
) {
    Surface(modifier = Modifier.fillMaxSize(), color = Color(0xFFF8FAFC)) {
        Column(
            modifier = Modifier
                .fillMaxSize()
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
            Spacer(modifier = Modifier.height(16.dp))
            Text(
                text = "SafeNest Parent",
                fontSize = 26.sp,
                fontWeight = FontWeight.Bold,
                color = Color(0xFF0F172A)
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "Monitor screen time, block apps, track GPS safe zones, and manage your child's phone from anywhere.",
                fontSize = 14.sp,
                color = Color(0xFF475569)
            )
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
            Spacer(modifier = Modifier.height(24.dp))
            Button(
                onClick = onSignInClick,
                enabled = !signingIn,
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) {
                Text(if (signingIn) "Signing in..." else "Continue with Google")
            }
            Spacer(modifier = Modifier.height(10.dp))
            OutlinedButton(
                onClick = onBrowserSignInClick,
                enabled = !signingIn,
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) {
                Text("Continue with Google (Browser)")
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
            onDismiss = { showPairDialog = false },
            onCreate = { name, age, deviceName, code ->
                scope.launch {
                    val id = repo.createChildDevice(parentId, name, age, deviceName, code)
                    selectedChildId = id
                    showPairDialog = false
                }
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
                                scope.launch { repo.toggleLock(parentId, child.id, !child.isLocked) }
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
                                    repo.updateDailyLimit(parentId, child.id, child.dailyLimitMinutes + 30)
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
                            onClick = { scope.launch { repo.sendCommand(parentId, child.id, "capture_screen") } },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Filled.PhoneAndroid, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Screen", fontSize = 12.sp)
                        }
                        Button(
                            onClick = { scope.launch { repo.sendCommand(parentId, child.id, "capture_rear_camera") } },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Filled.PhotoCamera, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("Camera", fontSize = 12.sp)
                        }
                        Button(
                            onClick = { scope.launch { repo.sendCommand(parentId, child.id, "start_audio") } },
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
                                context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                            },
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("Open in Maps")
                        }
                        OutlinedButton(
                            onClick = { scope.launch { repo.sendCommand(parentId, child.id, "sync_location") } },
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
                            scope.launch { repo.updateDailyLimit(parentId, child.id, sliderVal.toInt()) }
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
                            scope.launch { repo.toggleSchedule(parentId, child.id, sched.id, enabled) }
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
                                        repo.updateAppRule(
                                            parentId,
                                            child.id,
                                            rule.id,
                                            status,
                                            if (status == "blocked") 0 else rule.dailyLimitMinutes.coerceAtLeast(30)
                                        )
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
                            TextButton(onClick = { scope.launch { repo.resolveAlert(parentId, childId, alert.id) } }) {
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
    onDismiss: () -> Unit,
    onCreate: (name: String, age: Int, deviceName: String, code: String) -> Unit
) {
    var name by remember { mutableStateOf("") }
    var ageText by remember { mutableStateOf("10") }
    var deviceName by remember { mutableStateOf("Android Phone") }
    val code = remember { Random.nextInt(100000, 999999).toString() }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Pair New Child Device") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Child Name") }, singleLine = true)
                OutlinedTextField(value = ageText, onValueChange = { ageText = it }, label = { Text("Age") }, singleLine = true)
                OutlinedTextField(value = deviceName, onValueChange = { deviceName = it }, label = { Text("Device Name") }, singleLine = true)
                Text("Pairing Code: $code", fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
                Text("Parent ID: $parentId", fontFamily = FontFamily.Monospace, fontSize = 11.sp)
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    if (name.isNotBlank()) {
                        onCreate(name.trim(), ageText.toIntOrNull() ?: 10, deviceName.trim(), code)
                    }
                }
            ) { Text("Create & Pair") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancel") }
        }
    )
}
