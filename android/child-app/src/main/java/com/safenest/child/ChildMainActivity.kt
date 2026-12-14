package com.safenest.child

import android.Manifest
import android.app.Activity
import android.app.admin.DevicePolicyManager
import android.content.ComponentName
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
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
import androidx.core.content.ContextCompat
import com.google.android.gms.auth.api.signin.GoogleSignIn
import com.google.android.gms.auth.api.signin.GoogleSignInOptions
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.common.api.CommonStatusCodes
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.auth.OAuthProvider
import com.safenest.core.ChildDevice
import com.safenest.core.FirebaseConfigProvider
import com.safenest.core.SafeNestRepository
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import java.security.MessageDigest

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

class ChildMainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val auth = FirebaseConfigProvider.auth(this)
        val repo = SafeNestRepository(FirebaseConfigProvider.firestore(this))

        setContent {
            MaterialTheme(
                colorScheme = lightColorScheme(
                    primary = Color(0xFF0284C7),
                    onPrimary = Color.White,
                    background = Color(0xFFF8FAFC),
                    surface = Color.White,
                    onSurface = Color(0xFF0F172A)
                )
            ) {
                ChildAppRoot(auth = auth, repo = repo)
            }
        }
    }
}

@Composable
fun ChildAppRoot(auth: FirebaseAuth, repo: SafeNestRepository) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var currentUser by remember { mutableStateOf(auth.currentUser) }
    var boundChildId by remember { mutableStateOf(ChildPrefs.getChildId(context)) }
    var boundParentId by remember { mutableStateOf(ChildPrefs.getParentId(context)) }
    var authError by remember { mutableStateOf<String?>(null) }
    var signingIn by remember { mutableStateOf(false) }

    DisposableEffect(auth) {
        val listener = FirebaseAuth.AuthStateListener { firebaseAuth ->
            currentUser = firebaseAuth.currentUser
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

    fun launchBrowserSignIn() {
        val activity = context.findActivity()
        if (activity == null) {
            authError = "Unable to launch browser sign-in."
            return
        }
        scope.launch {
            signingIn = true
            authError = null
            try {
                val provider = OAuthProvider.newBuilder("google.com").build()
                auth.startActivityForSignInWithProvider(activity, provider).await()
            } catch (e: Exception) {
                val actualSha1 = readApkSha1(context) ?: "unknown"
                authError = "Google sign-in failed: ${e.localizedMessage ?: "Unknown error"} (pkg=${context.packageName}, sha1=$actualSha1)"
            } finally {
                signingIn = false
            }
        }
    }

    LaunchedEffect(Unit) {
        val pending = auth.pendingAuthResult
        if (pending != null) {
            signingIn = true
            try {
                pending.await()
                authError = null
            } catch (e: Exception) {
                authError = e.localizedMessage ?: "Pending Google sign-in failed."
            } finally {
                signingIn = false
            }
        }
    }

    val signInLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        scope.launch {
            signingIn = true
            try {
                val task = GoogleSignIn.getSignedInAccountFromIntent(result.data)
                val account = task.getResult(ApiException::class.java)
                val idToken = account.idToken ?: error("Missing ID token")
                auth.signInWithCredential(GoogleAuthProvider.getCredential(idToken, null)).await()
                authError = null
            } catch (e: ApiException) {
                val actualSha1 = readApkSha1(context) ?: "unknown"
                if (e.statusCode == CommonStatusCodes.DEVELOPER_ERROR && actualSha1 == SAFENEST_DEBUG_SHA1) {
                    signingIn = false
                    launchBrowserSignIn()
                    return@launch
                }
                authError = when (e.statusCode) {
                    CommonStatusCodes.DEVELOPER_ERROR ->
                        "Error 10: This APK was signed with an old key ($actualSha1). Push the latest code to GitHub, rebuild the APK, and install the new build — or tap 'Sign In via Browser (Google)' below."
                    12501 -> "Sign-in was canceled."
                    else -> "Google Sign-In failed (code ${e.statusCode}): ${e.localizedMessage ?: "Unknown error"}"
                }
            } catch (e: Exception) {
                authError = e.localizedMessage ?: "Sign-in failed"
            } finally {
                signingIn = false
            }
        }
    }

    val user = currentUser
    when {
        user == null -> {
            Surface(modifier = Modifier.fillMaxSize(), color = Color(0xFFF8FAFC)) {
                Column(
                    modifier = Modifier.fillMaxSize().padding(24.dp),
                    verticalArrangement = Arrangement.Center,
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Icon(Icons.Filled.Shield, contentDescription = null, tint = Color(0xFF0284C7), modifier = Modifier.size(56.dp))
                    Spacer(modifier = Modifier.height(16.dp))
                    Text("SafeNest Kids Setup", fontSize = 24.sp, fontWeight = FontWeight.Bold)
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        "Parent: sign in with your family Google account to link this child device.",
                        fontSize = 14.sp,
                        color = Color(0xFF475569)
                    )
                    if (authError != null) {
                        Spacer(modifier = Modifier.height(12.dp))
                        Card(
                            colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2)),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = authError!!,
                                color = Color(0xFFB91C1C),
                                fontSize = 12.sp,
                                modifier = Modifier.padding(12.dp)
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(20.dp))
                    Button(
                        onClick = {
                            authError = null
                            signInLauncher.launch(googleSignInClient.signInIntent)
                        },
                        enabled = !signingIn,
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Text(if (signingIn) "Signing in..." else "Sign In as Parent to Link")
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedButton(
                        onClick = { launchBrowserSignIn() },
                        enabled = !signingIn,
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Text("Sign In via Browser (Google)")
                    }
                }
            }
        }

        boundChildId == null || boundParentId == null -> {
            PairByCodeScreen(
                parentId = user.uid,
                repo = repo,
                onBound = { child ->
                    ChildPrefs.saveBinding(context, user.uid, child.id, child.name, child.pairingCode)
                    boundParentId = user.uid
                    boundChildId = child.id
                    if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                        ContextCompat.startForegroundService(context, Intent(context, ChildGuardianService::class.java))
                    }
                }
            )
        }

        else -> {
            ChildCompanionDashboard(
                parentId = boundParentId!!,
                childId = boundChildId!!,
                repo = repo
            )
        }
    }
}

@Composable
fun PairByCodeScreen(
    parentId: String,
    repo: SafeNestRepository,
    onBound: (ChildDevice) -> Unit
) {
    val scope = rememberCoroutineScope()
    var pairingCode by remember { mutableStateOf("") }
    var statusMsg by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }

    Surface(modifier = Modifier.fillMaxSize(), color = Color(0xFFF8FAFC)) {
        Column(
            modifier = Modifier.fillMaxSize().padding(24.dp),
            verticalArrangement = Arrangement.Center
        ) {
            Text("Enter 6-Digit Pairing Code", fontSize = 22.sp, fontWeight = FontWeight.Bold)
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                "Find this code in the SafeNest Parent app or Web Console.",
                fontSize = 13.sp,
                color = Color(0xFF64748B)
            )
            Spacer(modifier = Modifier.height(16.dp))
            OutlinedTextField(
                value = pairingCode,
                onValueChange = { if (it.length <= 6) pairingCode = it.filter(Char::isDigit) },
                label = { Text("6-Digit Code") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            if (statusMsg != null) {
                Spacer(modifier = Modifier.height(8.dp))
                Text(statusMsg!!, color = Color(0xFFDC2626), fontSize = 12.sp)
            }
            Spacer(modifier = Modifier.height(16.dp))
            Button(
                onClick = {
                    scope.launch {
                        busy = true
                        statusMsg = null
                        try {
                            val match = repo.findChildByPairingCode(parentId, pairingCode)
                            if (match != null) {
                                onBound(match)
                            } else {
                                statusMsg = "No child profile matched code $pairingCode."
                            }
                        } catch (e: Exception) {
                            statusMsg = e.localizedMessage ?: "Failed to check pairing code."
                        } finally {
                            busy = false
                        }
                    }
                },
                enabled = !busy && pairingCode.length == 6,
                modifier = Modifier.fillMaxWidth().height(48.dp)
            ) {
                Text(if (busy) "Linking..." else "Link This Device")
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChildCompanionDashboard(
    parentId: String,
    childId: String,
    repo: SafeNestRepository
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val child by repo.observeChild(parentId, childId).collectAsState(initial = null)
    var sosFeedback by remember { mutableStateOf<String?>(null) }

    val permLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { grants ->
        val hasLoc = grants[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            grants[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (hasLoc) {
            ContextCompat.startForegroundService(context, Intent(context, ChildGuardianService::class.java))
        }
    }

    LaunchedEffect(Unit) {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
            ContextCompat.startForegroundService(context, Intent(context, ChildGuardianService::class.java))
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("SafeNest Kids", fontWeight = FontWeight.Bold) }
            )
        }
    ) { padding ->
        LazyColumn(
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.fillMaxSize().padding(padding)
        ) {
            item {
                val c = child
                Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = "Protected: ${c?.name ?: ChildPrefs.getChildName(context)}",
                            fontSize = 18.sp,
                            fontWeight = FontWeight.Bold
                        )
                        val remaining = ((c?.dailyLimitMinutes ?: 180) - (c?.usedMinutesToday ?: 0)).coerceAtLeast(0)
                        Text(
                            text = "Screen Time Left Today: ${remaining}m",
                            fontFamily = FontFamily.Monospace,
                            color = Color(0xFF0284C7),
                            fontWeight = FontWeight.SemiBold
                        )
                        Text(
                            text = if (c?.isLocked == true) "Status: Locked by Parent" else "Status: Active",
                            fontSize = 13.sp,
                            color = if (c?.isLocked == true) Color(0xFFDC2626) else Color(0xFF15803D)
                        )
                    }
                }
            }

            item {
                Button(
                    onClick = {
                        scope.launch {
                            runCatching {
                                repo.createAlert(
                                    parentId = parentId,
                                    childId = childId,
                                    type = "sos",
                                    severity = "critical",
                                    title = "SOS Emergency Alert from ${child?.name ?: "Child"}",
                                    detail = "Child pressed SOS button on ${child?.deviceName ?: "Android phone"}."
                                )
                            }.onSuccess {
                                sosFeedback = "SOS sent to your parent!"
                            }.onFailure { err ->
                                sosFeedback = err.localizedMessage ?: "Failed to send SOS."
                            }
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDC2626)),
                    modifier = Modifier.fillMaxWidth().height(54.dp)
                ) {
                    Icon(Icons.Filled.Warning, contentDescription = null)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Send SOS to Parent", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                }
                if (sosFeedback != null) {
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(sosFeedback!!, color = Color(0xFF15803D), fontSize = 12.sp)
                }
            }

            item {
                Text("Required Protection Permissions", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
            }

            item {
                Card(colors = CardDefaults.cardColors(containerColor = Color.White)) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        OutlinedButton(
                            onClick = {
                                val perms = mutableListOf(
                                    Manifest.permission.ACCESS_FINE_LOCATION,
                                    Manifest.permission.CAMERA,
                                    Manifest.permission.RECORD_AUDIO
                                )
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                                    perms.add(Manifest.permission.POST_NOTIFICATIONS)
                                }
                                permLauncher.launch(perms.toTypedArray())
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("1. Grant Location, Camera & Audio")
                        }
                        OutlinedButton(
                            onClick = {
                                context.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("2. Enable App Blocker (Accessibility)")
                        }
                        OutlinedButton(
                            onClick = {
                                context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("3. Enable Social Notification Sync")
                        }
                        OutlinedButton(
                            onClick = {
                                val intent = Intent(
                                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                    Uri.parse("package:${context.packageName}")
                                )
                                context.startActivity(intent)
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("4. Allow Display Over Other Apps")
                        }
                        OutlinedButton(
                            onClick = {
                                val adminComponent = ComponentName(context, SafeNestDeviceAdminReceiver::class.java)
                                val intent = Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN).apply {
                                    putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, adminComponent)
                                    putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION, "Protects SafeNest Kids from unauthorized removal.")
                                }
                                context.startActivity(intent)
                            },
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("5. Enable Uninstall Protection (Device Admin)")
                        }
                    }
                }
            }
        }
    }
}
