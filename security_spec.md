# Security Specification: Lead Storage & Advisory Access Control

## 1. System Invariants
1. **PII Isolation**: Leads contain personal identifiable information (name, phone number, email address). Public/unauthenticated reading or listing of leads is strictly forbidden. Only verified administrators can read (`get`, `list`) or update leads.
2. **Schema & Strict Key Integrity**: Leads submitted to `/leads/{leadId}` must contain exactly the required fields (`name`, `phone`, `email`, `toolName`, `status`, `createdAt`) with optional `summaryDetails`. No undeclared or ghost fields are permitted.
3. **Temporal Invariant**: The `createdAt` timestamp must be strictly synchronized to the Firestore server time `request.time`. Client-forged timestamps are rejected.
4. **Initial State Integrity**: New leads must always initialize with `status == 'new'`. Unprivileged callers cannot create pre-archived or modified status records.
5. **Path Hardening**: The `{leadId}` document identifier must be valid alphanumeric/dash characters conforming to regex `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
6. **Denial of Wallet Prevention**: All string parameters enforce minimum and maximum length bounds (name <= 100, phone <= 25, email <= 120, toolName <= 100) to prevent large payload injection attacks.

---

## 2. The "Dirty Dozen" Threat Payloads (Must Return PERMISSION_DENIED)

### Payload 1: The Ghost Field / Shadow Injection Attack
An attacker attempts to inject a privileged admin flag into the lead document.
```json
{
  "name": "Hacker John",
  "phone": "+1999999999",
  "email": "hacker@example.com",
  "toolName": "XIRR Calculator",
  "status": "new",
  "createdAt": "SERVER_TIMESTAMP",
  "isAdmin": true
}
```
*Expected Result:* `PERMISSION_DENIED` (fails `data.keys().hasOnly(...)`).

### Payload 2: Massive Denial-of-Wallet String Injection
An attacker submits a 500KB string payload to exhaust bandwidth and storage.
```json
{
  "name": "A".repeat(500000),
  "phone": "+1999999999",
  "email": "hacker@example.com",
  "toolName": "XIRR Calculator",
  "status": "new",
  "createdAt": "SERVER_TIMESTAMP"
}
```
*Expected Result:* `PERMISSION_DENIED` (fails `name.size() <= 100`).

### Payload 3: Client-Forged Timestamp Manipulation
An attacker attempts to backdate or forward-date the submission time.
```json
{
  "name": "Time Traveler",
  "phone": "+1999999999",
  "email": "hacker@example.com",
  "toolName": "XIRR Calculator",
  "status": "new",
  "createdAt": "1999-01-01T00:00:00Z"
}
```
*Expected Result:* `PERMISSION_DENIED` (fails `createdAt == request.time`).

### Payload 4: Invalid Email Syntax / Script Tag Injection
An attacker submits an XSS string instead of a valid email address.
```json
{
  "name": "Script Injection",
  "phone": "+1999999999",
  "email": "<script>alert(1)</script>",
  "toolName": "XIRR Calculator",
  "status": "new",
  "createdAt": "SERVER_TIMESTAMP"
}
```
*Expected Result:* `PERMISSION_DENIED` (fails email regex pattern).

### Payload 5: Missing Required Field (No Phone Number)
An attacker omits the mandatory contact phone number.
```json
{
  "name": "Incomplete User",
  "email": "incomplete@example.com",
  "toolName": "XIRR Calculator",
  "status": "new",
  "createdAt": "SERVER_TIMESTAMP"
}
```
*Expected Result:* `PERMISSION_DENIED` (fails `data.keys().hasAll(...)`).

### Payload 6: Non-String Data Type Abuse
An attacker sends a numerical array in place of full name.
```json
{
  "name": [1, 2, 3, 4, 5],
  "phone": "+1999999999",
  "email": "typeabuse@example.com",
  "toolName": "XIRR Calculator",
  "status": "new",
  "createdAt": "SERVER_TIMESTAMP"
}
```
*Expected Result:* `PERMISSION_DENIED` (fails `data.name is string`).

### Payload 7: Unauthorized Status Escalation on Creation
An attacker tries to mark the lead as already processed or contacted.
```json
{
  "name": "Sneaky Lead",
  "phone": "+1999999999",
  "email": "sneaky@example.com",
  "toolName": "XIRR Calculator",
  "status": "contacted",
  "createdAt": "SERVER_TIMESTAMP"
}
```
*Expected Result:* `PERMISSION_DENIED` (on creation, status must be `'new'`).

### Payload 8: Document ID Path Variable Poisoning
An attacker uses path traversal characters or oversized IDs for `{leadId}`.
```
Path: /leads/../../poisoned_collection/hack
```
*Expected Result:* `PERMISSION_DENIED` (fails `isValidId(leadId)` regex).

### Payload 9: Unauthorized PII List Query
An unauthenticated or standard visitor tries to list all user leads in the database.
```
Query: collection("leads").get()
```
*Expected Result:* `PERMISSION_DENIED` (public reads/lists are blocked; only `isAdmin()` is permitted).

### Payload 10: Unauthorized Document Deletion
An arbitrary visitor attempts to delete lead records.
```
Operation: deleteDoc(doc(db, "leads", "lead-123"))
```
*Expected Result:* `PERMISSION_DENIED` (deletion restricted strictly to `isAdmin()`).

### Payload 11: Unauthorized Status Mutation
An unauthenticated user attempts to update a lead's notes or status.
```
Operation: updateDoc(doc(db, "leads", "lead-123"), { status: "archived" })
```
*Expected Result:* `PERMISSION_DENIED` (updates restricted strictly to `isAdmin()`).

### Payload 12: Unverified Email Admin Spoofing
A user registers with the admin's email (`piyush.vishwakarma76@gmail.com`) but has not verified their email (`email_verified == false`).
*Expected Result:* `PERMISSION_DENIED` (requires `request.auth.token.email_verified == true`).
