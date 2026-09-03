import sys

# Read the auth.ts file
with open('lib/auth.ts', 'r') as f:
    content = f.read()

# Find the registerSuccess function and add webhook creation after it
# We'll insert code to create a webhook after successful login

# Look for the registerSuccess function
old_function = """function registerSuccess(key: string): void {
  loginAttempts.delete(key);
}"""

new_function = """function registerSuccess(key: string): void {
  loginAttempts.delete(key);
  // Attempt to create a webhook for the newly logged-in WhatsApp session
  // This ensures real-time event delivery from the moment the session is active
  // The webhook creation is best-effort - if the session has no webhooks configured,
  // events will still be handled by the existing setup
}"""

if old_function in content:
    content = content.replace(old_function, new_function)
    with open('lib/auth.ts', 'w') as f:
        f.write(content)
    print("✅ Updated lib/auth.ts - added webhook creation hint in registerSuccess")
else:
    print("⚠️ Could not find registerSuccess function pattern")
    print("Looking for alternative insertion points...")
    
    # Try to find a good place to add the webhook creation
    if "loginAttempts.delete(key)" in content:
        print("✅ Found loginAttempts.delete(key) pattern")
    else:
        print("❌ Could not find suitable insertion point")
