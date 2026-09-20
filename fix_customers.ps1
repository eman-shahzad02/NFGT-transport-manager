$lines = Get-Content "Customers.tsx"

# Build the correct middle section as a single text block
$middle = @'
        <View style={styles.modalButtons}>
          <SecondaryButton
            title="Cancel"
            variant="ghost"
            onPress={() => {
              setShowFormModal(false);
              setEditing(null);
              setForm(EMPTY_FORM);
            }}
          />
          <PrimaryButton
            title={editing ? 'Save Changes' : 'Add Customer'}
            onPress={handleSave}
            loading={saving}
          />
        </View>
      </BottomSheet>

      {/* Customer Details BottomSheet */}
      <BottomSheet
        visible={showDetailsModal}
        onClose={() => setShowDetailsModal(false)}
        title="Customer Details"
        showClose
      >
        {selectedCustomer && (
          <View style={styles.detailSection}>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>ID:</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>{selectedCustomer.id}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Name:</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>{selectedCustomer.name}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Phone:</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>{selectedCustomer.phone}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Email:</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>
                {selectedCustomer.email || '—'}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Address:</Text>
              <Text style={[styles.detailValue, { color: colors.text }]}>
                {selectedCustomer.address || '—'}
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status:</Text>
              <StatusChip status={selectedCustomer.status} />
            </View>
          </View>
        )}

        <View style={styles.modalButtons}>
          <SecondaryButton
            title="Close"
            variant="ghost"
            onPress={() => setShowDetailsModal(false)}
          />
          {selectedCustomer && (
            <PrimaryButton
              title="Edit"
              onPress={() => openEditModal(selectedCustomer)}
            />
          )}
        </View>
      </BottomSheet>
'@ -split "`r`n"

# Fix line 213 (0-indexed = 212): StatusChip indentation
$lines[212] = '          <StatusChip status={item.status} size="small" />'

# Build new file:
# Lines 1-270 (0-269) - keep
# Skip line 271 (duplicate comment)
# Lines 272-339 (271-338) - keep
# Replace lines 340-596 with middle section
# Lines 597-end (596-...) - keep

$beginning = $lines[0..269] + $lines[271..338]
$ending = $lines[596..($lines.Length - 1)]

$newContent = $beginning + $middle + $ending

$newContent | Set-Content "Customers.tsx"

Write-Host "File rewritten with $($newContent.Length) lines"
Write-Host "Original had $($lines.Length) lines"