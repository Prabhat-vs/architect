import { db } from './firebase-config.js';
import { collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

/**
 * Checks if a username is unique and available across the entire database.
 * * @param {string} desiredUsername - The username the user wants to claim.
 * @param {string} [excludeUid=null] - (Optional) The current user's UID. This ensures they don't trigger a "username taken" error against their own current username when updating their profile.
 * @returns {Promise<Object>} - Returns an object: { available: boolean, cleanName: string, message: string }
 */
export async function checkUsername(desiredUsername, excludeUid = null) {
    if (!desiredUsername || desiredUsername.trim() === "") {
        return { available: false, cleanName: "", message: "Username cannot be empty." };
    }

    try {
        // 1. Sanitize the username: 
        // Remove spaces, remove '@' symbols, and convert to lowercase.
        // This prevents someone from making "@architect " to copy "@architect"
        const cleanUsername = desiredUsername.toLowerCase().replace(/[@\s]/g, '');

        if (cleanUsername.length < 3) {
            return { available: false, cleanName: cleanUsername, message: "Username must be at least 3 characters." };
        }

        // 2. Query Firestore to see if ANY user has this exact username
        const usersRef = collection(db, "users");
        const q = query(usersRef, where("username", "==", cleanUsername));
        const querySnapshot = await getDocs(q);

        let isTaken = false;

        querySnapshot.forEach((doc) => {
            // If the document we found belongs to someone ELSE, the name is taken!
            if (doc.id !== excludeUid) {
                isTaken = true;
            }
        });

        if (isTaken) {
            return { available: false, cleanName: cleanUsername, message: `The username @${cleanUsername} is already taken.` };
        }

        // 3. Success! It is available.
        return { available: true, cleanName: cleanUsername, message: "Username is available!" };

    } catch (error) {
        console.error("Master Validator Error:", error);
        throw new Error("Could not verify username due to a server error.");
    }
}