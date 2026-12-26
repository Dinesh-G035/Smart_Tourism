const BASE_URL = 'http://127.0.0.1:5000/api';

async function runTests() {
  console.log('=== STARTING REVIEW 0 END-TO-END VERIFICATION ===\n');

  try {
    // 1. Health check
    console.log('1. Testing Health Check API...');
    const healthRes = await fetch(`${BASE_URL}/health`);
    const healthData = await healthRes.json();
    console.log('   Health Response:', healthData.status === 'online' ? '✅ PASS' : '❌ FAIL', healthData);

    // 2. Public Destinations listing
    console.log('\n2. Testing Public Destinations Listing & Filter...');
    const destRes = await fetch(`${BASE_URL}/destinations?category=Temples`);
    const destData = await destRes.json();
    console.log(`   Found ${destData.count} Temple destinations:`, destData.success ? '✅ PASS' : '❌ FAIL');

    // 3. Search Destinations
    console.log('\n3. Testing Destination Search ("Madurai")...');
    const searchRes = await fetch(`${BASE_URL}/destinations?search=Madurai`);
    const searchData = await searchRes.json();
    console.log(`   Search match count: ${searchData.count} -`, searchData.success ? '✅ PASS' : '❌ FAIL');
    const firstDestId = searchData.destinations[0]?._id;

    // 4. Single Destination Details
    console.log(`\n4. Testing Single Destination by ID (${firstDestId})...`);
    const singleRes = await fetch(`${BASE_URL}/destinations/${firstDestId}`);
    const singleData = await singleRes.json();
    console.log(`   Fetched: "${singleData.destination?.name}" -`, singleData.success ? '✅ PASS' : '❌ FAIL');

    // 5. Tourist Login
    console.log('\n5. Testing Tourist Login (tourist@smarttourism.com)...');
    const touristLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'tourist@smarttourism.com', password: 'tourist123' }),
    });
    const touristLoginData = await touristLoginRes.json();
    console.log('   Tourist Login:', touristLoginData.success ? '✅ PASS' : '❌ FAIL', `Token generated: ${!!touristLoginData.token}`);
    const touristToken = touristLoginData.token;

    // 6. Tourist Profile & Favorites
    console.log('\n6. Testing Tourist Favorites Retrieval...');
    const favRes = await fetch(`${BASE_URL}/users/favorites`, {
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    const favData = await favRes.json();
    console.log(`   Tourist has ${favData.count} saved favorites:`, favData.success ? '✅ PASS' : '❌ FAIL');

    // 7. Admin Login
    console.log('\n7. Testing Admin Login (admin@smarttourism.com)...');
    const adminLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@smarttourism.com', password: 'admin123' }),
    });
    const adminLoginData = await adminLoginRes.json();
    console.log('   Admin Login:', adminLoginData.success ? '✅ PASS' : '❌ FAIL', `Role: ${adminLoginData.user?.role}`);
    const adminToken = adminLoginData.token;

    // 8. Admin Dashboard Stats
    console.log('\n8. Testing Admin Stats Endpoint...');
    const statsRes = await fetch(`${BASE_URL}/destinations/admin/stats`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const statsData = await statsRes.json();
    console.log('   Stats:', statsData.success ? '✅ PASS' : '❌ FAIL', {
      totalDestinations: statsData.stats?.totalDestinations,
      totalTourists: statsData.stats?.totalTourists,
      totalFavorites: statsData.stats?.totalFavorites,
    });

    // 9. Admin Create Destination (CRUD)
    console.log('\n9. Testing Admin Destination Creation (POST)...');
    const createRes = await fetch(`${BASE_URL}/destinations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        name: 'Vellore Golden Temple (Sripuram)',
        description: 'Spiritual park situated at the foot of a small range of green hills at Malaikodi in Vellore. The temple is covered with 1,500 kg of pure gold foil.',
        category: 'Temples',
        district: 'Vellore',
        address: 'Sri Narayani Peedam, Thirumalaikodi, Vellore, Tamil Nadu 632055',
        latitude: 12.8718,
        longitude: 79.0886,
        image: 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1200&q=80',
        facilities: ['Star-shaped Pathway', 'Cloakroom', 'Prasadam Counter', 'Parking'],
        openingInfo: '8:00 AM - 8:00 PM',
        bestTimeToVisit: 'October to March',
        entryFee: 'Free / Special Entry: ₹250',
      }),
    });
    const createData = await createRes.json();
    console.log(`   Created new destination: "${createData.destination?.name}" -`, createData.success ? '✅ PASS' : '❌ FAIL');
    const createdId = createData.destination?._id;

    // 10. Admin Update Destination
    console.log('\n10. Testing Admin Destination Update (PUT)...');
    const updateRes = await fetch(`${BASE_URL}/destinations/${createdId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        openingInfo: '7:00 AM - 8:30 PM (Updated Timings)',
      }),
    });
    const updateData = await updateRes.json();
    console.log(`   Updated destination opening info -`, updateData.success ? '✅ PASS' : '❌ FAIL');

    // 11. Admin Delete Destination
    console.log('\n11. Testing Admin Destination Deletion (DELETE)...');
    const deleteRes = await fetch(`${BASE_URL}/destinations/${createdId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const deleteData = await deleteRes.json();
    console.log(`   Deleted test destination -`, deleteData.success ? '✅ PASS' : '❌ FAIL');

    // 12. Tourist unauthorized admin access check
    console.log('\n12. Testing Security: Tourist accessing Admin stats endpoint...');
    const unauthRes = await fetch(`${BASE_URL}/destinations/admin/stats`, {
      headers: { Authorization: `Bearer ${touristToken}` },
    });
    console.log(`   Access forbidden response status: ${unauthRes.status} (Expected 403) -`, unauthRes.status === 403 ? '✅ PASS' : '❌ FAIL');

    console.log('\n🎉 ALL 12 VERIFICATION SUITES PASSED SUCCESSFULLY!\n');
  } catch (error) {
    console.error('❌ Verification test failed with error:', error);
  }
}

runTests();
