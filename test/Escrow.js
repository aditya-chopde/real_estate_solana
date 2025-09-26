const { wait } = require('@testing-library/user-event/dist/utils');
const { expect } = require('chai');
const { ethers } = require('hardhat');

const tokens = (n) => {
    return ethers.utils.parseUnits(n.toString(), 'ether')
}

describe('Escrow', () => {
    let seller, buyer, inspector, lender;
    let realEstate, escrow;

    beforeEach(async () => {
        // Set up accounts
        [buyer, seller, inspector, lender] = await ethers.getSigners()

        // Deploy RealEstate
        const RealEstate = await ethers.getContractFactory("RealEstate");
        realEstate = await RealEstate.deploy();

        // console.log(realEstate.address)
        // console.log(realEstate)

        // Mint
        let transaction = await realEstate.connect(seller).mint("https://ipfs.io/ipfs/QmTudSYeM7mz3PkYEWXWqPjomRPHogcMFSq7XAvsvsgAPS")
        await transaction.wait();

        //Deploy Escrow
        const Escrow = await ethers.getContractFactory("Escrow")
        escrow = await Escrow.deploy(
            realEstate.address,
            seller.address,
            inspector.address,
            lender.address
        );

        // approve property
        transaction = await realEstate.connect(seller).approve(escrow.address, 1)
        await transaction.wait()

        // List property
        transaction = await escrow.connect(seller).list(1, buyer.address, tokens(10), tokens(5))
        await transaction.wait()
    })

    describe("Deployment", () => {
        // Checking all the addresses are assigned properly
        it("Returns nftAddress", async () => {
            const result_realEstate = await escrow.nftAddress()
            expect(result_realEstate).to.be.equal(realEstate.address)
        })

        it("Returns seller", async () => {
            const result_seller = await escrow.seller();
            expect(result_seller).to.be.equal(seller.address)
        })
        
        it("Returns inspector", async () => {
            const result_inspector = await escrow.inspector();
            expect(result_inspector).to.be.equal(inspector.address)
        })
        
        it("Returns lender", async () => {
            const result_lender = await escrow.lender();
            expect(result_lender).to.be.equal(lender.address)
        })
    })

    describe("Listing Property", ()=>{
        it("Updates as listed", async()=>{
            const result = await escrow.isListed(1)
            expect(result).to.be.equal(true)
        })

        it("Update the ownership", async()=>{
            expect(await realEstate.ownerOf(1)).to.be.equal(escrow.address)
        })

        it("Returns a buyer", async()=>{
            const result = await escrow.buyer(1);
            expect(result).to.be.equal(buyer.address)
        })

        it("Returns a purchase price", async()=>{
            const result = await escrow.purchasePrice(1);
            expect(result).to.be.equal(tokens(10))
        })

        it("Returns a escrow amount", async()=>{
            const result = await escrow.escrowAmount(1);
            expect(result).to.be.equal(tokens(5))
        })
    })

    describe("Deposits", ()=>{
        it("Updates contract balance", async()=>{
            const transaction = await escrow.connect(buyer).depositEarnest(1, {value: tokens(5)})
            await transaction.wait()

            const result = await escrow.getBalance();
            expect(result).to.be.equal(tokens(5))
        })
    })

    describe("Inspections", ()=>{
        it("Updates Inspection Status", async()=>{
            const transaction = await escrow.connect(inspector).updateInspectionStatus(1, true)
            await transaction.wait()

            const result = await escrow.inspectionPassed(1)
            expect(result).to.be.equal(true)
        })
    })

    describe("Approval", ()=>{
        it("Approve Sale", async ()=>{
            let transaction = await escrow.connect(buyer).approveSale(1)
            await transaction.wait()

            transaction = await escrow.connect(seller).approveSale(1)
            await transaction.wait()

            transaction = await escrow.connect(lender).approveSale(1)
            await transaction.wait()

            expect(await escrow.approval(1, buyer.address)).to.be.equal(true)
            expect(await escrow.approval(1, seller.address)).to.be.equal(true)
            expect(await escrow.approval(1, lender.address)).to.be.equal(true)
        })
    })

    describe("Sale", async()=>{
        beforeEach(async()=>{
            let transaction = await escrow.connect(buyer).depositEarnest(1, {value: tokens(5)})
            await transaction.wait();

            transaction = await escrow.connect(inspector).updateInspectionStatus(1, true);
            await transaction.wait()

            transaction = await escrow.connect(buyer).approveSale(1);
            await transaction.wait()

            transaction = await escrow.connect(seller).approveSale(1)
            await transaction.wait()
            
            transaction = await escrow.connect(lender).approveSale(1)
            await transaction.wait()

            await lender.sendTransaction({to: escrow.address, value: tokens(5)})

            transaction = await escrow.connect(seller).finalizeSale(1);
            await transaction.wait();
        })

        it("Updates Ownership", async()=>{
            expect(await realEstate.ownerOf(1)).to.be.equal(buyer.address)
        })

        it("Updates balance", async () =>{
            expect(await escrow.getBalance()).to.be.equal(0)
        })
    })
})
